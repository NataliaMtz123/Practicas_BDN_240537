"use strict";

const { randomUUID } = require("node:crypto");
const { query, withContext } = require("../db/postgres");
const { errors } = require("../utils/errors");
const { pageParams, paged, sortParams, dateRange, boolValue } = require("../utils/http");
const { ORDER_TRANSITIONS } = require("../config/constants");
const { isElevated, isOperations } = require("./access");
const { Tracking } = require("../models/mongodb");
const { isMongoReady, u3Documents } = require("../db/mongo");
const audit = require("../audit/service");
const productsService = require("./products.service");

function orderKey() {
  const stamp = Date.now().toString(36).toUpperCase();
  const rand = randomUUID().slice(0, 8).toUpperCase();
  return `U3-${stamp}-${rand}`;
}

async function findOrder(id, transaction = null, { forUpdate = false } = {}) {
  const rows = await query(
    `SELECT o.*, u.email AS buyer_email, u.nickname AS buyer_nickname
       FROM tb_orders o
       JOIN tb_users u ON u.id = o.user_id
      WHERE o.id = :id
      ${forUpdate ? "FOR UPDATE OF o" : ""}`,
    { id },
    transaction
  );
  return rows[0] || null;
}

async function findByIdempotency(key) {
  if (!key) return null;
  const rows = await query(
    `SELECT o.*, u.email AS buyer_email, u.nickname AS buyer_nickname
       FROM tb_orders o
       JOIN tb_users u ON u.id = o.user_id
      WHERE o.idempotency_key = :key`,
    { key }
  );
  return rows[0] || null;
}

async function itemsOf(orderId, transaction = null) {
  return query(
    `SELECT i.*, p.sku, p.status AS product_status
       FROM tbd_order_items i
       JOIN tb_products p ON p.id = i.product_id
      WHERE i.buyer_order_id = :orderId
      ORDER BY i.id`,
    { orderId },
    transaction
  );
}

async function shipmentsOf(orderId) {
  return query("SELECT * FROM tb_shipments WHERE buyer_order_id = :orderId ORDER BY id", { orderId });
}

async function paymentsOf(orderId) {
  return query(
    `SELECT p.*, pm.name AS payment_method
       FROM tb_payments p
       JOIN tb_payment_methods pm ON pm.id = p.payment_method_id
      WHERE p.order_id = :orderId
      ORDER BY p.id`,
    { orderId }
  );
}

async function returnsOf(orderId) {
  return query(
    `SELECT r.*, json_agg(ri.* ORDER BY ri.id) FILTER (WHERE ri.id IS NOT NULL) AS items
       FROM tb_returns r
       LEFT JOIN tbd_return_items ri ON ri.return_id = r.id
      WHERE r.buyer_order_id = :orderId
      GROUP BY r.id
      ORDER BY r.id`,
    { orderId }
  );
}

async function cancellationsOf(orderId) {
  return query(
    `SELECT c.*, json_agg(ci.* ORDER BY ci.id) FILTER (WHERE ci.id IS NOT NULL) AS items
       FROM tb_order_cancellations c
       LEFT JOIN tbd_cancellation_items ci ON ci.cancellation_id = c.id
      WHERE c.order_id = :orderId
      GROUP BY c.id
      ORDER BY c.id`,
    { orderId }
  );
}

async function sellerHasItems(orderId, userId) {
  const rows = await query(
    "SELECT 1 FROM tbd_order_items WHERE buyer_order_id = :orderId AND provider_id = :userId LIMIT 1",
    { orderId, userId }
  );
  return rows.length > 0;
}

async function assertOrderAccess(actor, order, { write = false } = {}) {
  if (!actor) throw errors.unauthorized();
  if (isElevated(actor) || actor.role === "support") return;
  if (Number(order.user_id) === Number(actor.id)) {
    if (write && actor.role !== "buyer" && actor.role !== "common") {
      throw errors.forbidden("Solo el comprador puede modificar su pedido");
    }
    return;
  }
  if (actor.role === "seller" && await sellerHasItems(order.id, actor.id)) return;
  throw errors.forbidden("No tiene acceso a este pedido");
}

async function resolveProvider(productId, transaction) {
  const rows = await query(
    `SELECT pup.user_id
       FROM tbd_products_users_providers pup
       JOIN tb_users u ON u.id = pup.user_id
      WHERE pup.product_id = :productId AND pup.status = true AND u.status = true
      ORDER BY CASE pup.type_ownership WHEN 'Owner' THEN 0 ELSE 1 END, pup.user_id
      LIMIT 1`,
    { productId },
    transaction
  );
  if (!rows.length) throw errors.conflict(`El producto ${productId} no tiene proveedor activo`);
  return rows[0].user_id;
}

async function syncTracking(order, items, actor, context) {
  if (!isMongoReady()) {
    throw Object.assign(new Error("MongoDB no disponible para seguimiento"), { code: "MONGO_UNAVAILABLE" });
  }
  const trackingNumber = `TRK-${order.key}`;
  let document = await Tracking.findOne({ ...u3Documents, order_id: order.id, status: { $ne: "canceled" } }).lean();
  let created = false;

  const now = new Date();
  if (!document) {
    try {
      document = (await Tracking.create({
        _id: randomUUID(),
        shipment_id: `SHIP-${order.id}-${randomUUID().slice(0, 8)}`,
        order_id: order.id,
        seller_user_id: items[0]?.provider_id ?? null,
        tracking_number: trackingNumber,
        carrier: "Por asignar",
        package_no: 1,
        simulation_only: false,
        order_status: "Pending",
        status: "pending",
        estimated_delivery: new Date(now.getTime() + 5 * 24 * 3600 * 1000),
        events: [{
          sequence_no: 1,
          occurred_at: now,
          status: "pending",
          description: "Pedido registrado; seguimiento inicializado"
        }],
        source: "api",
        demo: false,
        creation_date: now,
        last_update: now
      })).toObject();
      created = true;
    } catch (error) {
      if (error.code !== 11000) throw error;
      document = await Tracking.findOne({ ...u3Documents, order_id: order.id, tracking_number: trackingNumber }).lean();
      if (!document) throw error;
    }
  }

  await withContext(
    { actorId: actor?.id, actorRole: actor?.role, requestId: context?.requestId, clientIp: context?.ip },
    async (transaction) => {
      await query(
        `UPDATE tb_orders
            SET tracking_document_id = :documentId, hybrid_status = 'SYNCED', last_update = now()
          WHERE id = :id AND (hybrid_status <> 'SYNCED' OR tracking_document_id IS DISTINCT FROM :documentId)`,
        { id: order.id, documentId: document._id }, transaction
      );
      await query(
        `UPDATE tb_u3_hybrid_operations
            SET status = 'SYNCED', nosql_state = 'COMMITTED', last_error = NULL, updated_at = now()
          WHERE idempotency_key = :key AND status <> 'SYNCED'`,
        { key: `order:${order.id}:tracking` }, transaction
      );
    }
  );

  if (created) await audit.recordMongoEvent({
    requestId: context?.requestId,
    actorId: actor?.id,
    actorRole: actor?.role || "system",
    actorEmail: actor?.email,
    ip: context?.ip,
    operation: "Create",
    collection: "col_shipment_tracking",
    recordId: document._id,
    description: `Seguimiento inicial del pedido ${order.id}`,
    after: document,
    jobId: context?.jobId
  });

  return { document, created };
}

async function markHybridPending(order, error, context) {
  const key = `order:${order.id}:tracking`;
  await query(
    `INSERT INTO tb_u3_hybrid_operations
       (request_id, idempotency_key, operation, resource, record_id, sql_state, nosql_state, status, payload, attempts, last_error)
     VALUES (:requestId, :key, 'CREATE_TRACKING', 'col_shipment_tracking', :recordId, 'COMMITTED', 'PENDING', 'PENDING', CAST(:payload AS jsonb), 1, :error)
     ON CONFLICT (idempotency_key) DO UPDATE
       SET attempts = tb_u3_hybrid_operations.attempts + 1,
           last_error = EXCLUDED.last_error,
           status = 'PENDING',
           updated_at = now()
     WHERE tb_u3_hybrid_operations.status <> 'SYNCED'`,
    {
      requestId: context?.requestId || `job-${randomUUID()}`,
      key,
      recordId: String(order.id),
      payload: JSON.stringify({ order_id: order.id, key: order.key }),
      error: String(error.message).slice(0, 1000)
    }
  ).catch((dbError) => console.error("No se pudo registrar operación híbrida pendiente:", dbError.message));

  await query(
    "UPDATE tb_orders SET hybrid_status = 'PENDING', last_update = now() WHERE id = :id AND hybrid_status <> 'SYNCED'",
    { id: order.id }
  ).catch((dbError) => console.error("No se pudo marcar pedido PENDING:", dbError.message));

  await audit.recordSqlEvent({
    requestId: context?.requestId,
    actorId: context?.actorId ?? null,
    actorRole: context?.actorRole || "not_registered",
    ip: context?.ip,
    operation: "ERROR",
    outcome: "ERROR",
    engine: "hybrid",
    resource: "orders",
    recordId: order.id,
    description: `Integración NoSQL pendiente para el pedido ${order.id}: ${error.message}`.slice(0, 1000),
    source: "api"
  });
}

async function create(data, actor, context) {
  if (!actor) throw errors.unauthorized();
  if (!["buyer", "common", "admin", "superadmin"].includes(actor.role)) {
    throw errors.forbidden("Solo compradores o administradores pueden crear pedidos");
  }

  const buyerId = actor.role === "buyer" || actor.role === "common" ? actor.id : (data.user_id || actor.id);
  const idempotencyKey = data.idempotency_key || `auto:${actor.id}:${randomUUID()}`;
  const replay = async (previous) => {
    if (Number(previous.user_id) !== Number(buyerId)) throw errors.conflict("Clave de idempotencia ocupada");
    const items = await itemsOf(previous.id);
    return { order: buildOrder(previous, items), replayed: true, hybrid: { pending: previous.hybrid_status === "PENDING" } };
  };
  const previous = await findByIdempotency(idempotencyKey);
  if (previous) return replay(previous);

  let concurrentOrder;
  const orderId = await withContext(
    { actorId: actor.id, actorRole: actor.role, requestId: context.requestId, clientIp: context.ip },
    async (transaction) => {
      if (data.address_id) {
        const address = await query(
          "SELECT id FROM tb_user_addresses WHERE id = :id AND user_id = :buyerId AND status = true",
          { id: data.address_id, buyerId },
          transaction
        );
        if (!address.length) throw errors.unprocessable("El domicilio no existe o no pertenece al comprador");
      }

      const lines = [];
      for (const item of data.items) {
        const productRows = await query(
          `SELECT id, sku, name, current_price, current_stock, status
             FROM tb_products WHERE id = :id FOR UPDATE`,
          { id: item.product_id },
          transaction
        );
        const product = productRows[0];
        if (!product || !product.status) throw errors.unprocessable(`Producto ${item.product_id} no disponible`);
        if (product.current_stock < item.quantity) {
          throw errors.conflict(`Existencia insuficiente para ${product.sku}`, {
            product_id: product.id, requested: item.quantity, available: product.current_stock
          });
        }
        const providerId = await resolveProvider(product.id, transaction);
        lines.push({ product, quantity: item.quantity, providerId });
      }

      const key = orderKey();
      const inserted = await query(
        `INSERT INTO tb_orders
           (key, user_id, total_products, total_cost, status_string, subtotal, shipping_cost,
            fulfillment_status, idempotency_key, request_id, hybrid_status)
         VALUES (:key, :buyerId, 0, 0, 'Registered', 0, :shipping, 'Pending', :idempotencyKey, :requestId, 'PENDING')
         RETURNING id`,
        {
          key,
          buyerId,
          shipping: data.shipping_cost ?? 0,
          idempotencyKey,
          requestId: context.requestId ?? null
        },
        transaction
      );
      const newId = inserted[0].id;
      await query(
        `INSERT INTO tb_u3_hybrid_operations
           (request_id, idempotency_key, operation, resource, record_id, sql_state, nosql_state, status, payload)
         VALUES (:requestId, :key, 'CREATE_TRACKING', 'col_shipment_tracking', :recordId, 'COMMITTED', 'PENDING',
                 'PENDING', CAST(:payload AS jsonb))`,
        {
          requestId: context.requestId || `job-${randomUUID()}`, key: `order:${newId}:tracking`,
          recordId: String(newId), payload: JSON.stringify({ order_id: newId, key })
        },
        transaction
      );

      for (const line of lines) {
        await query(
          `INSERT INTO tbd_order_items
             (buyer_order_id, product_id, provider_id, product_name, quantity, unit_price)
           VALUES (:orderId, :productId, :providerId, :name, :quantity, :price)`,
          {
            orderId: newId,
            productId: line.product.id,
            providerId: line.providerId,
            name: line.product.name,
            quantity: line.quantity,
            price: line.product.current_price
          },
          transaction
        );
        await query(
          `UPDATE tb_products
              SET current_stock = current_stock - :quantity, last_update = now()
            WHERE id = :productId`,
          { quantity: line.quantity, productId: line.product.id },
          transaction
        );
        await query(
          `DELETE FROM tbd_cart_items WHERE product_id = :productId AND cart_id IN
             (SELECT id FROM tb_carts WHERE user_id = :buyerId)`,
          { productId: line.product.id, buyerId },
          transaction
        );
      }
      return newId;
    }
  ).catch(async (error) => {
    if (error.parent?.code === "23505" && /idempot/i.test(error.parent?.constraint || "")) {
      const existing = await findByIdempotency(idempotencyKey);
      if (existing) {
        concurrentOrder = existing;
        return existing.id;
      }
    }
    throw error;
  });
  if (concurrentOrder) return replay(concurrentOrder);

  const order = await findOrder(orderId);
  const items = await itemsOf(orderId);
  let hybrid = { pending: false, created: false };
  try {
    const result = await syncTracking(order, items, actor, { ...context, actorId: actor.id, actorRole: actor.role });
    hybrid = { pending: false, created: result.created };
  } catch (error) {
    hybrid = { pending: true, error: "Seguimiento MongoDB pendiente de reconciliación" };
    await markHybridPending(order, error, { ...context, actorId: actor.id, actorRole: actor.role });
  }

  await context.audit?.({
    operation: "CREATE",
    resource: "orders",
    recordId: orderId,
    outcome: hybrid.pending ? "PENDING" : "SUCCESS",
    description: `Pedido ${order.key} creado con ${items.length} partidas${hybrid.pending ? " (NoSQL pendiente)" : ""}`,
    after: { id: orderId, key: order.key, total: order.total_cost, hybrid_status: hybrid.pending ? "PENDING" : "SYNCED" }
  });

  const fresh = await findOrder(orderId);
  return { order: buildOrder(fresh, items), replayed: false, hybrid: { ...hybrid, status: fresh.hybrid_status } };
}

function buildOrder(row, items) {
  return {
    ...row,
    items: items.map((item) => ({ ...item }))
  };
}

async function list(queryParams = {}, actor) {
  const { page, limit, offset } = pageParams(queryParams, 100);
  const replacements = {};
  const clauses = [];
  if (!actor) throw errors.unauthorized();

  if (actor.role === "buyer" || actor.role === "common") {
    replacements.actorId = actor.id;
    clauses.push("o.user_id = :actorId");
  } else if (actor.role === "seller") {
    replacements.actorId = actor.id;
    clauses.push(`EXISTS (
      SELECT 1 FROM tbd_order_items i
       WHERE i.buyer_order_id = o.id AND i.provider_id = :actorId
    )`);
  } else if (!isOperations(actor)) {
    throw errors.forbidden();
  }

  if (queryParams.user_id) {
    replacements.userId = Number(queryParams.user_id);
    clauses.push("o.user_id = :userId");
  }
  if (queryParams.status) {
    replacements.status = queryParams.status;
    clauses.push("o.status_string = :status");
  }
  if (queryParams.hybrid_status) {
    replacements.hybridStatus = queryParams.hybrid_status;
    clauses.push("o.hybrid_status = :hybridStatus");
  }
  if (queryParams.active !== undefined) {
    replacements.active = boolValue(queryParams.active);
    clauses.push("o.status = :active");
  }
  const { from, to } = dateRange(queryParams);
  if (from) {
    replacements.from = from;
    clauses.push("o.creation_date >= :from");
  }
  if (to) {
    replacements.to = to;
    clauses.push("o.creation_date <= :to");
  }
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  const sort = sortParams(queryParams, ["id", "creation_date", "status_string", "total_cost"], {
    column: "creation_date", order: "desc"
  });

  const totalRows = await query(`SELECT count(*)::int AS total FROM tb_orders o ${where}`, replacements);
  replacements.limitValue = limit;
  replacements.offsetValue = offset;
  const rows = await query(
    `SELECT o.*, u.email AS buyer_email, u.nickname AS buyer_nickname
       FROM tb_orders o
       JOIN tb_users u ON u.id = o.user_id
       ${where}
      ORDER BY o.${sort.column} ${sort.order.toUpperCase()}, o.id DESC
      LIMIT :limitValue OFFSET :offsetValue`,
    replacements
  );
  return paged(rows, totalRows[0].total, { page, limit });
}

async function getById(id, actor, { includeItems = true } = {}) {
  const order = await findOrder(id);
  if (!order) throw errors.notFound("Pedido no encontrado");
  await assertOrderAccess(actor, order);
  const result = { ...order };
  if (includeItems) {
    result.items = await itemsOf(id);
    result.shipments = await shipmentsOf(id);
    result.payments = await paymentsOf(id);
    result.cancellations = await cancellationsOf(id);
    result.returns = await returnsOf(id);
  }
  return result;
}

async function assertStatusAccess(actor, order, nextStatus) {
  if (!actor) throw errors.unauthorized();
  if (isElevated(actor) || actor.role === "support") return;
  const owns = Number(order.user_id) === Number(actor.id);
  if (owns && (actor.role === "buyer" || actor.role === "common")) {
    if (nextStatus !== "Canceled") throw errors.forbidden("El comprador solo puede cancelar su pedido");
    if (!["Registered", "Payed"].includes(order.status_string)) {
      throw errors.conflict("El pedido ya no puede cancelarse en su estado actual");
    }
    return;
  }
  if (actor.role === "seller" && await sellerHasItems(order.id, actor.id)) {
    if (!["Sended", "Delivered", "Devolved"].includes(nextStatus)) {
      throw errors.forbidden("El vendedor solo puede actualizar el cumplimiento de su pedido");
    }
    return;
  }
  throw errors.forbidden("No puede cambiar el estado de este pedido");
}

async function updateStatus(id, data, actor, context) {
  const order = await findOrder(id);
  if (!order) throw errors.notFound("Pedido no encontrado");
  await assertStatusAccess(actor, order, data.status);
  if (data.status === order.status_string) throw errors.conflict("El pedido ya tiene ese estado");
  const allowed = ORDER_TRANSITIONS[order.status_string] || [];
  if (!allowed.includes(data.status)) {
    throw errors.conflict(`Transición no permitida: ${order.status_string} → ${data.status}`, { allowed });
  }

  const items = await itemsOf(id);
  await withContext(
    { actorId: actor.id, actorRole: actor.role, requestId: context.requestId, clientIp: context.ip },
    async (transaction) => {
      const fulfillment = data.status === "Delivered" ? "Delivered"
        : data.status === "Sended" ? "Shipped"
        : data.status === "Canceled" ? "Canceled"
        : data.status === "Devolved" ? "Returned"
        : null;
      await query(
        `UPDATE tb_orders
            SET status_string = :status,
                fulfillment_status = COALESCE(:fulfillment, fulfillment_status),
                last_update = now()
          WHERE id = :id`,
        { id, status: data.status, fulfillment },
        transaction
      );

      if (data.status === "Canceled") {
        for (const item of items) {
          await query(
            "UPDATE tb_products SET current_stock = current_stock + :quantity, last_update = now() WHERE id = :productId",
            { quantity: item.quantity, productId: item.product_id },
            transaction
          );
        }
      }
      if (data.status === "Sended") {
        await query(
          `UPDATE tb_shipments
              SET shipment_status = 'InTransit', shipped_at = COALESCE(shipped_at, now())
            WHERE buyer_order_id = :id AND shipment_status IN ('Pending','LabelCreated','ReadyToShip')`,
          { id },
          transaction
        );
      }
      if (data.status === "Delivered") {
        await query(
          `UPDATE tb_shipments
              SET shipment_status = 'Delivered', delivered_at = COALESCE(delivered_at, now())
            WHERE buyer_order_id = :id`,
          { id },
          transaction
        );
      }
    }
  );

  if (["Sended", "Delivered", "Devolved", "Canceled"].includes(data.status) && isMongoReady()) {
    try {
      const doc = await Tracking.findOne({ ...u3Documents, order_id: id, status: { $ne: "canceled" } });
      if (doc) {
        const statusMap = { Sended: "in_transit", Delivered: "delivered", Devolved: "returned", Canceled: "canceled" };
        const next = statusMap[data.status];
        if (next) {
          const last = doc.events?.length ? doc.events[doc.events.length - 1] : null;
          doc.events.push({
            sequence_no: (last?.sequence_no || 0) + 1,
            occurred_at: new Date(),
            status: next,
            description: data.reason || `Estado del pedido: ${data.status}`
          });
          doc.status = next;
          doc.order_status = data.status === "Sended" ? "Sent" : data.status;
          doc.last_update = new Date();
          await doc.save();
          await audit.recordMongoEvent({
            requestId: context.requestId, actorId: actor.id, actorRole: actor.role, ip: context.ip,
            operation: "Update", collection: "col_shipment_tracking", recordId: doc._id,
            description: `Seguimiento actualizado por estado ${data.status}`, after: doc.toObject()
          });
        }
      }
    } catch (error) {
      await markHybridPending(order, error, { ...context, actorId: actor.id, actorRole: actor.role });
    }
  }

  await context.audit?.({
    operation: "UPDATE", resource: "orders", recordId: id,
    description: `Pedido ${order.key}: ${order.status_string} → ${data.status}`,
    before: { status_string: order.status_string }, after: { status_string: data.status }
  });
  return getById(id, actor);
}

async function pendingTracking(id, actor, context) {
  const order = await findOrder(id);
  if (!order) throw errors.notFound("Pedido no encontrado");
  if (!isElevated(actor) && actor.role !== "support") throw errors.forbidden();
  const items = await itemsOf(id);
  const result = await syncTracking(order, items, actor, context);
  return { order_id: id, document: result.document, created: result.created };
}

module.exports = {
  create,
  list,
  getById,
  updateStatus,
  itemsOf,
  shipmentsOf,
  findOrder,
  assertOrderAccess,
  pendingTracking,
  buildOrder
};
