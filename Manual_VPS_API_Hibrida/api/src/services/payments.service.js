"use strict";

const { randomUUID } = require("node:crypto");
const { query, withContext } = require("../db/postgres");
const { errors } = require("../utils/errors");
const { pageParams, paged, sortParams } = require("../utils/http");
const { isElevated, isOperations } = require("./access");
const ordersService = require("./orders.service");

async function orderForPayment(orderId) {
  const order = await ordersService.findOrder(orderId);
  if (!order) throw errors.notFound("Pedido no encontrado");
  return order;
}

async function listPayments(queryParams = {}, actor) {
  const { page, limit, offset } = pageParams(queryParams, 100);
  const replacements = {};
  const clauses = [];
  if (actor.role === "buyer" || actor.role === "common") {
    replacements.actorId = actor.id;
    clauses.push("o.user_id = :actorId");
  } else if (actor.role === "seller") {
    replacements.actorId = actor.id;
    clauses.push(`EXISTS (SELECT 1 FROM tbd_order_items i
      WHERE i.buyer_order_id = o.id AND i.provider_id = :actorId)`);
  } else if (!isOperations(actor)) {
    throw errors.forbidden();
  }
  if (queryParams.order_id) {
    replacements.orderId = Number(queryParams.order_id);
    clauses.push("p.order_id = :orderId");
  }
  if (queryParams.payment_status) {
    replacements.status = queryParams.payment_status;
    clauses.push("p.payment_status = :status");
  }
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  const sort = sortParams(queryParams, ["id", "order_id", "creation_date"], { column: "id", order: "desc" });
  const totalRows = await query(
    `SELECT count(*)::int AS total FROM tb_payments p JOIN tb_orders o ON o.id = p.order_id ${where}`,
    replacements
  );
  replacements.limitValue = limit;
  replacements.offsetValue = offset;
  const rows = await query(
    `SELECT p.*, pm.name AS payment_method, o.key AS order_key
       FROM tb_payments p
       JOIN tb_payment_methods pm ON pm.id = p.payment_method_id
       JOIN tb_orders o ON o.id = p.order_id
       ${where}
      ORDER BY p.${sort.column} ${sort.order.split(" ")[0].toUpperCase()}, p.id DESC
      LIMIT :limitValue OFFSET :offsetValue`,
    replacements
  );
  return paged(rows, totalRows[0].total, { page, limit });
}

async function getPayment(id, actor) {
  const rows = await query(
    `SELECT p.*, o.user_id AS buyer_id, o.key AS order_key
       FROM tb_payments p JOIN tb_orders o ON o.id = p.order_id
      WHERE p.id = :id`,
    { id }
  );
  if (!rows.length) throw errors.notFound("Pago no encontrado");
  const payment = rows[0];
  if (actor.role === "buyer" || actor.role === "common") {
    if (Number(payment.buyer_id) !== Number(actor.id)) throw errors.forbidden();
  } else if (actor.role === "seller") {
    const owns = await query(
      "SELECT 1 FROM tbd_order_items WHERE buyer_order_id = :orderId AND provider_id = :userId LIMIT 1",
      { orderId: payment.order_id, userId: actor.id }
    );
    if (!owns.length) throw errors.forbidden();
  } else if (!isOperations(actor)) {
    throw errors.forbidden();
  }
  return payment;
}

async function listOrderPayments(orderId, queryParams, actor) {
  await ordersService.getById(orderId, actor, { includeItems: false });
  return listPayments({ ...queryParams, order_id: orderId }, actor);
}

async function listPaymentTransactions(paymentId, queryParams, actor) {
  await getPayment(paymentId, actor);
  const { page, limit, offset } = pageParams(queryParams, 100);
  const countRows = await query(
    "SELECT count(*)::int AS total FROM tb_payment_transaction WHERE payment_id = :paymentId",
    { paymentId }
  );
  const rows = await query(
    `SELECT id, payment_id, refund_id, transaction_type, transaction_status,
            amount, currency, provider, provider_transaction_id, response_code,
            request_date, response_date, creation_date
       FROM tb_payment_transaction
      WHERE payment_id = :paymentId
      ORDER BY request_date DESC NULLS LAST, id DESC
      LIMIT :limitValue OFFSET :offsetValue`,
    { paymentId, limitValue: limit, offsetValue: offset }
  );
  return paged(rows, countRows[0].total, { page, limit });
}

async function createPayment(data, actor, context) {
  const order = await orderForPayment(data.order_id);
  await ordersService.assertOrderAccess(actor, order);
  if (!isElevated(actor) && actor.role !== "support" && Number(order.user_id) !== Number(actor.id)) {
    throw errors.forbidden();
  }
  if (["Canceled", "Devolved"].includes(order.status_string)) {
    throw errors.conflict("El pedido no admite pagos en su estado actual");
  }
  const method = await query(
    "SELECT * FROM tb_payment_methods WHERE id = :id AND status = true",
    { id: data.payment_method_id }
  );
  if (!method.length) throw errors.unprocessable("Método de pago no válido");

  const paidRows = await query(
    `SELECT COALESCE(sum(amount), 0)::numeric AS paid
       FROM tb_payments
      WHERE order_id = :orderId AND payment_status IN ('Paid','Authorized','PartiallyRefunded')`,
    { orderId: data.order_id }
  );
  const paid = Number(paidRows[0].paid);
  const outstanding = Number(order.total_cost) - paid;
  if (data.amount > outstanding + 0.005) {
    throw errors.conflict("El monto excede el saldo del pedido", {
      total: Number(order.total_cost), paid, outstanding: Number(outstanding.toFixed(2))
    });
  }

  const result = await withContext(
    { actorId: actor.id, actorRole: actor.role, requestId: context.requestId, clientIp: context.ip },
    async (transaction) => {
      const status = data.payment_status || "Pending";
      const rows = await query(
        `INSERT INTO tb_payments
           (order_id, payment_method_id, amount, currency, payment_status, provider, provider_reference, paid_date)
         VALUES
           (:orderId, :methodId, :amount, COALESCE(:currency, 'MXN'), :status, :provider, :reference,
            CASE WHEN :status IN ('Paid') THEN now() ELSE NULL END)
         RETURNING *`,
        {
          orderId: data.order_id,
          methodId: data.payment_method_id,
          amount: data.amount,
          currency: data.currency ?? "MXN",
          status,
          provider: data.provider ?? null,
          reference: data.provider_reference ?? null
        },
        transaction
      );
      const payment = rows[0];
      await query(
        `INSERT INTO tb_payment_transaction
           (payment_id, transaction_type, transaction_status, amount, currency, provider,
            provider_transaction_id, idempotency_key, response_code, response_message, response_date)
         VALUES
           (:paymentId, 'Payment', :txStatus, :amount, :currency, :provider, :providerTx,
            :idempotency, '00', :message, now())`,
        {
          paymentId: payment.id,
          txStatus: status === "Paid" ? "Success" : status === "Failed" ? "Failed" : "Pending",
          amount: data.amount,
          currency: data.currency ?? "MXN",
          provider: data.provider ?? null,
          providerTx: data.provider_reference ?? `TX-${randomUUID()}`,
          idempotency: `payment:${payment.id}:${randomUUID().slice(0, 8)}`,
          message: `Pago ${status}`
        },
        transaction
      );
      if (status === "Paid" && order.status_string === "Registered") {
        await query(
          "UPDATE tb_orders SET status_string = 'Payed', last_update = now() WHERE id = :id",
          { id: data.order_id },
          transaction
        );
      }
      return payment;
    }
  );

  await context.audit?.({
    operation: "CREATE", resource: "payments", recordId: result.id,
    description: `Pago registrado para el pedido ${data.order_id}`, after: result
  });
  return result;
}

async function updatePaymentStatus(id, data, actor, context) {
  if (!isElevated(actor) && actor.role !== "support") throw errors.forbidden();
  const current = await getPayment(id, actor);
  const status = data.payment_status;
  if (!status) throw errors.badRequest("payment_status es obligatorio");
  const row = await withContext(
    { actorId: actor.id, actorRole: actor.role, requestId: context.requestId, clientIp: context.ip },
    (transaction) => query(
      `UPDATE tb_payments
          SET payment_status = :status,
              paid_date = CASE WHEN :status = 'Paid' THEN COALESCE(paid_date, now()) ELSE paid_date END,
              provider_reference = COALESCE(:reference, provider_reference),
              last_update = now()
        WHERE id = :id
        RETURNING *`,
      { id, status, reference: data.provider_reference ?? null },
      transaction
    )
  );
  await context.audit?.({
    operation: "UPDATE", resource: "payments", recordId: id,
    description: `Pago ${current.id}: ${current.payment_status} → ${status}`,
    before: { payment_status: current.payment_status }, after: row[0]
  });
  return row[0];
}

async function listRefunds(queryParams = {}, actor) {
  const { page, limit, offset } = pageParams(queryParams, 100);
  const replacements = {};
  const clauses = [];
  if (actor.role === "buyer" || actor.role === "common") {
    replacements.actorId = actor.id;
    clauses.push("o.user_id = :actorId");
  } else if (!isOperations(actor)) {
    throw errors.forbidden();
  }
  if (queryParams.payment_id) {
    replacements.paymentId = Number(queryParams.payment_id);
    clauses.push("r.payment_id = :paymentId");
  }
  if (queryParams.refund_status) {
    replacements.status = queryParams.refund_status;
    clauses.push("r.refund_status = :status");
  }
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  const totalRows = await query(
    `SELECT count(*)::int AS total
       FROM tb_refunds r
       JOIN tb_payments p ON p.id = r.payment_id
       JOIN tb_orders o ON o.id = p.order_id ${where}`,
    replacements
  );
  replacements.limitValue = limit;
  replacements.offsetValue = offset;
  const rows = await query(
    `SELECT r.*, p.order_id
       FROM tb_refunds r
       JOIN tb_payments p ON p.id = r.payment_id
       JOIN tb_orders o ON o.id = p.order_id
       ${where}
      ORDER BY r.id DESC
      LIMIT :limitValue OFFSET :offsetValue`,
    replacements
  );
  return paged(rows, totalRows[0].total, { page, limit });
}

async function createRefund(data, actor, context) {
  if (!isElevated(actor) && actor.role !== "support") throw errors.forbidden("Solo soporte o administración autoriza reembolsos");
  const paymentRows = await query(
    `SELECT p.*, o.user_id AS buyer_id, o.id AS order_id
       FROM tb_payments p JOIN tb_orders o ON o.id = p.order_id
      WHERE p.id = :id`,
    { id: data.payment_id }
  );
  if (!paymentRows.length) throw errors.notFound("Pago no encontrado");
  const payment = paymentRows[0];

  if (data.reason === "Cancellation") {
    const rows = await query("SELECT 1 FROM tb_order_cancellations WHERE id = :id AND order_id = :orderId", {
      id: data.cancellation_id, orderId: payment.order_id
    });
    if (!rows.length) throw errors.unprocessable("La cancelación no corresponde al pedido del pago");
  }
  if (data.reason === "Return") {
    const rows = await query("SELECT 1 FROM tb_returns WHERE id = :id AND buyer_order_id = :orderId", {
      id: data.return_id, orderId: payment.order_id
    });
    if (!rows.length) throw errors.unprocessable("La devolución no corresponde al pedido del pago");
  }
  const refunded = await query(
    `SELECT COALESCE(sum(amount), 0)::numeric AS total
       FROM tb_refunds
      WHERE payment_id = :paymentId AND refund_status IN ('Pending','Approved','Processed')`,
    { paymentId: data.payment_id }
  );
  const available = Number(payment.amount) - Number(refunded[0].total);
  if (data.amount > available + 0.005) {
    throw errors.conflict("El reembolso excede el saldo disponible del pago", {
      payment_amount: Number(payment.amount), available: Number(available.toFixed(2))
    });
  }

  const row = await withContext(
    { actorId: actor.id, actorRole: actor.role, requestId: context.requestId, clientIp: context.ip },
    (transaction) => query(
      `INSERT INTO tb_refunds
         (payment_id, cancellation_id, return_id, reason, amount, currency, refund_status,
          provider, provider_reference, requested_by_user_id, reason_detail)
       VALUES
         (:paymentId, :cancellationId, :returnId, :reason, :amount, COALESCE(:currency, 'MXN'),
          'Pending', :provider, :reference, :actorId, :detail)
       RETURNING *`,
      {
        paymentId: data.payment_id,
        cancellationId: data.cancellation_id ?? null,
        returnId: data.return_id ?? null,
        reason: data.reason,
        amount: data.amount,
        currency: data.currency ?? "MXN",
        provider: data.provider ?? null,
        reference: data.provider_reference ?? null,
        actorId: actor.id,
        detail: data.reason_detail ?? null
      },
      transaction
    )
  );
  await context.audit?.({
    operation: "CREATE", resource: "refunds", recordId: row[0].id,
    description: `Reembolso solicitado para el pago ${data.payment_id}`, after: row[0]
  });
  return row[0];
}

async function updateRefundStatus(id, data, actor, context) {
  if (!isElevated(actor) && actor.role !== "support") throw errors.forbidden();
  const rows = await query("SELECT * FROM tb_refunds WHERE id = :id", { id });
  if (!rows.length) throw errors.notFound("Reembolso no encontrado");
  const current = rows[0];
  const status = data.refund_status;
  if (!status) throw errors.badRequest("refund_status es obligatorio");
  const updated = await withContext(
    { actorId: actor.id, actorRole: actor.role, requestId: context.requestId, clientIp: context.ip },
    async (transaction) => {
      const result = await query(
        `UPDATE tb_refunds
            SET refund_status = :status,
                processed_at = CASE WHEN :status IN ('Processed','Rejected') THEN now() ELSE processed_at END,
                provider_reference = COALESCE(:reference, provider_reference),
                last_update = now()
          WHERE id = :id
          RETURNING *`,
        { id, status, reference: data.provider_reference ?? null },
        transaction
      );
      await query(
        `INSERT INTO tb_payment_transaction
           (payment_id, refund_id, transaction_type, transaction_status, amount, currency, provider,
            provider_transaction_id, idempotency_key, response_code, response_message, response_date)
         VALUES
           (:paymentId, :refundId, 'Refund', :txStatus, :amount, :currency, :provider,
            :providerTx, :idempotency, '00', :message, now())`,
        {
          paymentId: current.payment_id,
          refundId: current.id,
          txStatus: status === "Processed" ? "Success" : status === "Rejected" ? "Failed" : "Pending",
          amount: current.amount,
          currency: current.currency,
          provider: current.provider,
          providerTx: `RF-${current.id}-${randomUUID().slice(0, 8)}`,
          idempotency: `refund:${current.id}:${status}:${randomUUID().slice(0, 8)}`,
          message: `Reembolso ${status}`
        },
        transaction
      );
      if (status === "Processed") {
        const totals = await query(
          `SELECT COALESCE(sum(amount), 0)::numeric AS refunded FROM tb_refunds
            WHERE payment_id = :paymentId AND refund_status = 'Processed'`,
          { paymentId: current.payment_id },
          transaction
        );
        const paymentRows = await query("SELECT amount FROM tb_payments WHERE id = :id", { id: current.payment_id }, transaction);
        const fully = Number(totals[0].refunded) >= Number(paymentRows[0].amount) - 0.005;
        await query(
          "UPDATE tb_payments SET payment_status = :status, last_update = now() WHERE id = :id",
          { id: current.payment_id, status: fully ? "Refunded" : "PartiallyRefunded" },
          transaction
        );
      }
      return result[0];
    }
  );
  await context.audit?.({
    operation: "UPDATE", resource: "refunds", recordId: id,
    description: `Reembolso ${id}: ${current.refund_status} → ${status}`,
    before: current, after: updated
  });
  return updated;
}

async function listReturns(queryParams = {}, actor) {
  const { page, limit, offset } = pageParams(queryParams, 100);
  const replacements = {};
  const clauses = [];
  if (actor.role === "buyer" || actor.role === "common") {
    replacements.actorId = actor.id;
    clauses.push("o.user_id = :actorId");
  } else if (actor.role === "seller") {
    replacements.actorId = actor.id;
    clauses.push(`EXISTS (SELECT 1 FROM tbd_order_items i
      WHERE i.buyer_order_id = o.id AND i.provider_id = :actorId)`);
  } else if (!isOperations(actor)) {
    throw errors.forbidden();
  }
  if (queryParams.buyer_order_id) {
    replacements.orderId = Number(queryParams.buyer_order_id);
    clauses.push("r.buyer_order_id = :orderId");
  }
  if (queryParams.return_status) {
    replacements.status = queryParams.return_status;
    clauses.push("r.return_status = :status");
  }
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  const totalRows = await query(
    `SELECT count(*)::int AS total FROM tb_returns r JOIN tb_orders o ON o.id = r.buyer_order_id ${where}`,
    replacements
  );
  replacements.limitValue = limit;
  replacements.offsetValue = offset;
  const rows = await query(
    `SELECT r.*, o.key AS order_key,
            (SELECT json_agg(ri.* ORDER BY ri.id) FROM tbd_return_items ri WHERE ri.return_id = r.id) AS items
       FROM tb_returns r JOIN tb_orders o ON o.id = r.buyer_order_id
       ${where}
      ORDER BY r.id DESC LIMIT :limitValue OFFSET :offsetValue`,
    replacements
  );
  return paged(rows, totalRows[0].total, { page, limit });
}

async function createReturn(data, actor, context) {
  const order = await orderForPayment(data.buyer_order_id);
  await ordersService.assertOrderAccess(actor, order);
  if (!["Delivered", "Sended", "Payed"].includes(order.status_string)) {
    throw errors.conflict("Solo pedidos pagados, enviados o entregados admiten devolución");
  }
  const existing = await query(
    "SELECT id FROM tb_returns WHERE buyer_order_id = :orderId AND return_status NOT IN ('Rejected','Closed')",
    { orderId: data.buyer_order_id }
  );
  if (existing.length) throw errors.conflict("El pedido ya tiene una devolución en proceso");

  const row = await withContext(
    { actorId: actor.id, actorRole: actor.role, requestId: context.requestId, clientIp: context.ip },
    (transaction) => query(
      `INSERT INTO tb_returns
         (buyer_order_id, requested_by_user_id, reason_code, reason_detail, return_carrier, return_tracking_number)
       VALUES (:orderId, :actorId, :reasonCode, :reasonDetail, :carrier, :tracking)
       RETURNING *`,
      {
        orderId: data.buyer_order_id,
        actorId: actor.id,
        reasonCode: data.reason_code ?? null,
        reasonDetail: data.reason_detail ?? null,
        carrier: data.return_carrier ?? null,
        tracking: data.return_tracking_number ?? null
      },
      transaction
    )
  );
  await context.audit?.({
    operation: "CREATE", resource: "returns", recordId: row[0].id,
    description: `Devolución solicitada para el pedido ${data.buyer_order_id}`, after: row[0]
  });
  return row[0];
}

async function updateReturnStatus(id, data, actor, context) {
  if (!isElevated(actor) && actor.role !== "support" && actor.role !== "seller") {
    throw errors.forbidden();
  }
  const rows = await query("SELECT * FROM tb_returns WHERE id = :id", { id });
  if (!rows.length) throw errors.notFound("Devolución no encontrada");
  const current = rows[0];
  const status = data.return_status;
  if (!status) throw errors.badRequest("return_status es obligatorio");
  const row = await withContext(
    { actorId: actor.id, actorRole: actor.role, requestId: context.requestId, clientIp: context.ip },
    (transaction) => query(
      `UPDATE tb_returns
          SET return_status = :status,
              return_carrier = COALESCE(:carrier, return_carrier),
              return_tracking_number = COALESCE(:tracking, return_tracking_number),
              authorized_at = CASE WHEN :status = 'Approved' THEN COALESCE(authorized_at, now()) ELSE authorized_at END,
              received_at = CASE WHEN :status IN ('Received','Closed') THEN COALESCE(received_at, now()) ELSE received_at END,
              closed_at = CASE WHEN :status IN ('Closed','Rejected') THEN COALESCE(closed_at, now()) ELSE closed_at END,
              internal_notes = COALESCE(:notes, internal_notes),
              last_update = now()
        WHERE id = :id
        RETURNING *`,
      {
        id, status,
        carrier: data.return_carrier ?? null,
        tracking: data.return_tracking_number ?? null,
        notes: data.internal_notes ?? null
      },
      transaction
    )
  );
  await context.audit?.({
    operation: "UPDATE", resource: "returns", recordId: id,
    description: `Devolución ${id}: ${current.return_status} → ${status}`,
    before: current, after: row[0]
  });
  return row[0];
}

async function listCancellations(queryParams = {}, actor) {
  const { page, limit, offset } = pageParams(queryParams, 100);
  const replacements = {};
  const clauses = [];
  if (actor.role === "buyer" || actor.role === "common") {
    replacements.actorId = actor.id;
    clauses.push("o.user_id = :actorId");
  } else if (actor.role === "seller") {
    replacements.actorId = actor.id;
    clauses.push(`EXISTS (SELECT 1 FROM tbd_order_items i
      WHERE i.buyer_order_id = o.id AND i.provider_id = :actorId)`);
  } else if (!isOperations(actor)) {
    throw errors.forbidden();
  }
  if (queryParams.order_id) {
    replacements.orderId = Number(queryParams.order_id);
    clauses.push("c.order_id = :orderId");
  }
  if (queryParams.cancellation_status) {
    replacements.status = queryParams.cancellation_status;
    clauses.push("c.cancellation_status = :status");
  }
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  const totalRows = await query(
    `SELECT count(*)::int AS total
       FROM tb_order_cancellations c JOIN tb_orders o ON o.id = c.order_id ${where}`,
    replacements
  );
  replacements.limitValue = limit;
  replacements.offsetValue = offset;
  const rows = await query(
    `SELECT c.*, o.key AS order_key,
            (SELECT json_agg(ci.* ORDER BY ci.id) FROM tbd_cancellation_items ci
              WHERE ci.cancellation_id = c.id) AS items
       FROM tb_order_cancellations c JOIN tb_orders o ON o.id = c.order_id
       ${where}
      ORDER BY c.id DESC LIMIT :limitValue OFFSET :offsetValue`,
    replacements
  );
  return paged(rows, totalRows[0].total, { page, limit });
}

async function createCancellation(data, actor, context, orderService = ordersService) {
  const order = await orderForPayment(data.order_id);
  await orderService.assertOrderAccess(actor, order);
  if (!["Registered", "Payed", "Attended"].includes(order.status_string)) {
    throw errors.conflict("El pedido ya no puede cancelarse en su estado actual");
  }
  const existing = await query(
    "SELECT id FROM tb_order_cancellations WHERE order_id = :orderId AND cancellation_status IN ('Requested','Reviewed','Approved')",
    { orderId: data.order_id }
  );
  if (existing.length) throw errors.conflict("El pedido ya tiene una cancelación en proceso");

  const result = await withContext(
    { actorId: actor.id, actorRole: actor.role, requestId: context.requestId, clientIp: context.ip },
    async (transaction) => {
      const rows = await query(
        `INSERT INTO tb_order_cancellations
           (order_id, requested_by_user_id, cancellation_scope, reason_code, reason_detail)
         VALUES (:orderId, :actorId, COALESCE(:scope, 'WholeOrder'), :reasonCode, :reasonDetail)
         RETURNING *`,
        {
          orderId: data.order_id,
          actorId: actor.id,
          scope: data.cancellation_scope,
          reasonCode: data.reason_code ?? null,
          reasonDetail: data.reason_detail ?? null
        },
        transaction
      );
      const cancellation = rows[0];
      if (data.order_item_ids?.length) {
        for (const itemId of data.order_item_ids) {
          const item = await query(
            "SELECT id, quantity FROM tbd_order_items WHERE id = :id AND buyer_order_id = :orderId",
            { id: itemId, orderId: data.order_id },
            transaction
          );
          if (!item.length) throw errors.unprocessable(`La partida ${itemId} no pertenece al pedido`);
          await query(
            `INSERT INTO tbd_cancellation_items (cancellation_id, order_item_id, quantity)
             VALUES (:cancellationId, :itemId, :quantity)`,
            { cancellationId: cancellation.id, itemId, quantity: item[0].quantity },
            transaction
          );
        }
      }
      return cancellation;
    }
  );
  await context.audit?.({
    operation: "CREATE", resource: "cancellations", recordId: result.id,
    description: `Cancelación solicitada para el pedido ${data.order_id}`, after: result
  });
  return result;
}

async function updateCancellationStatus(id, data, actor, context) {
  if (!isElevated(actor) && actor.role !== "support") throw errors.forbidden();
  const rows = await query("SELECT * FROM tb_order_cancellations WHERE id = :id", { id });
  if (!rows.length) throw errors.notFound("Cancelación no encontrada");
  const current = rows[0];
  const status = data.cancellation_status;
  if (!status) throw errors.badRequest("cancellation_status es obligatorio");
  const row = await withContext(
    { actorId: actor.id, actorRole: actor.role, requestId: context.requestId, clientIp: context.ip },
    (transaction) => query(
      `UPDATE tb_order_cancellations
          SET cancellation_status = :status,
              reviewed_at = CASE WHEN :status IN ('Reviewed','Approved','Rejected') THEN COALESCE(reviewed_at, now()) ELSE reviewed_at END,
              completed_at = CASE WHEN :status IN ('Completed','Rejected') THEN COALESCE(completed_at, now()) ELSE completed_at END,
              internal_notes = COALESCE(:notes, internal_notes),
              last_update = now()
        WHERE id = :id
        RETURNING *`,
      { id, status, notes: data.internal_notes ?? null },
      transaction
    )
  );

  if (["Approved", "Completed"].includes(status) && current.cancellation_scope === "WholeOrder") {
    try {
      await ordersService.updateStatus(current.order_id, { status: "Canceled", reason: "Cancelación aprobada" }, actor, context);
    } catch (error) {
      if (error.status !== 409) throw error;
    }
  }

  await context.audit?.({
    operation: "UPDATE", resource: "cancellations", recordId: id,
    description: `Cancelación ${id}: ${current.cancellation_status} → ${status}`,
    before: current, after: row[0]
  });
  return row[0];
}

module.exports = {
  listPayments,
  getPayment,
  listOrderPayments,
  listPaymentTransactions,
  createPayment,
  updatePaymentStatus,
  listRefunds,
  createRefund,
  updateRefundStatus,
  listReturns,
  createReturn,
  updateReturnStatus,
  listCancellations,
  createCancellation,
  updateCancellationStatus
};
