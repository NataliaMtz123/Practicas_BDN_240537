"use strict";

const { query, withContext } = require("../db/postgres");
const { errors } = require("../utils/errors");
const { pageParams, paged, sortParams } = require("../utils/http");
const { isElevated, isOperations } = require("./access");
const ordersService = require("./orders.service");

const TRANSITIONS = {
  Pending: ["LabelCreated", "ReadyToShip", "Canceled"],
  LabelCreated: ["ReadyToShip", "InTransit", "Canceled"],
  ReadyToShip: ["InTransit", "Canceled"],
  InTransit: ["OutForDelivery", "Delivered", "DeliveryFailed", "Lost", "Returned"],
  OutForDelivery: ["Delivered", "DeliveryFailed", "Returned"],
  DeliveryFailed: ["InTransit", "Returned"],
  Delivered: ["Returned"],
  Lost: ["Returned"],
  Returned: []
};

async function loadOrder(orderId, transaction = null) {
  const rows = await query("SELECT * FROM tb_orders WHERE id = :orderId", { orderId }, transaction);
  return rows[0] || null;
}

async function assertShipmentWrite(actor, order) {
  if (!actor) throw errors.unauthorized();
  if (isElevated(actor) || actor.role === "support") return;
  if (actor.role === "seller") {
    const rows = await query(
      "SELECT 1 FROM tbd_order_items WHERE buyer_order_id = :orderId AND provider_id = :userId LIMIT 1",
      { orderId: order.id, userId: actor.id }
    );
    if (rows.length) return;
  }
  throw errors.forbidden("Solo el vendedor del pedido o un administrador puede gestionar el envío");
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
    clauses.push(`EXISTS (SELECT 1 FROM tbd_order_items i
      WHERE i.buyer_order_id = s.buyer_order_id AND i.provider_id = :actorId)`);
  } else if (!isOperations(actor)) {
    throw errors.forbidden();
  }
  if (queryParams.buyer_order_id) {
    replacements.orderId = Number(queryParams.buyer_order_id);
    clauses.push("s.buyer_order_id = :orderId");
  }
  if (queryParams.shipment_status) {
    replacements.status = queryParams.shipment_status;
    clauses.push("s.shipment_status = :status");
  }
  if (queryParams.carrier) {
    replacements.carrier = `%${String(queryParams.carrier).slice(0, 100)}%`;
    clauses.push("s.carrier ILIKE :carrier");
  }
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  const sort = sortParams(queryParams, ["id", "buyer_order_id", "creation_date", "shipment_status"], {
    column: "id", order: "desc"
  });
  const totalRows = await query(
    `SELECT count(*)::int AS total FROM tb_shipments s
       JOIN tb_orders o ON o.id = s.buyer_order_id ${where}`,
    replacements
  );
  replacements.limitValue = limit;
  replacements.offsetValue = offset;
  const rows = await query(
    `SELECT s.*, o.key AS order_key, o.user_id AS buyer_id
       FROM tb_shipments s
       JOIN tb_orders o ON o.id = s.buyer_order_id
       ${where}
      ORDER BY s.${sort.column} ${sort.order.toUpperCase()}, s.id DESC
      LIMIT :limitValue OFFSET :offsetValue`,
    replacements
  );
  return paged(rows, totalRows[0].total, { page, limit });
}

async function getById(id, actor) {
  const rows = await query(
    `SELECT s.*, o.key AS order_key, o.user_id AS buyer_id
       FROM tb_shipments s JOIN tb_orders o ON o.id = s.buyer_order_id
      WHERE s.id = :id`,
    { id }
  );
  if (!rows.length) throw errors.notFound("Envío no encontrado");
  const shipment = rows[0];
  if (actor.role === "buyer" || actor.role === "common") {
    if (Number(shipment.buyer_id) !== Number(actor.id)) throw errors.forbidden();
  } else if (actor.role === "seller") {
    const owns = await query(
      "SELECT 1 FROM tbd_order_items WHERE buyer_order_id = :orderId AND provider_id = :userId LIMIT 1",
      { orderId: shipment.buyer_order_id, userId: actor.id }
    );
    if (!owns.length) throw errors.forbidden();
  } else if (!isOperations(actor)) {
    throw errors.forbidden();
  }
  return shipment;
}

async function create(orderId, data, actor, context) {
  const order = await loadOrder(orderId);
  if (!order) throw errors.notFound("Pedido no encontrado");
  await assertShipmentWrite(actor, order);
  if (data.address_id) {
    const address = await query(
      "SELECT 1 FROM tb_user_addresses WHERE id = :id AND user_id = :userId AND status = true",
      { id: data.address_id, userId: order.user_id }
    );
    if (!address.length) throw errors.unprocessable("El domicilio no pertenece al comprador");
  }
  const existing = await query("SELECT id FROM tb_shipments WHERE buyer_order_id = :orderId", { orderId });
  if (existing.length) throw errors.conflict("El pedido ya tiene un envío registrado");

  const row = await withContext(
    { actorId: actor.id, actorRole: actor.role, requestId: context.requestId, clientIp: context.ip },
    (transaction) => query(
      `INSERT INTO tb_shipments
         (buyer_order_id, address_id, recipient_name, recipient_phone, address_line_1, address_line_2,
          city, state_region, postal_code, country_code, carrier, service_level, tracking_number,
          tracking_url, shipment_status, shipping_cost, shipped_at, estimated_delivery_at)
       VALUES
         (:orderId, :addressId, :recipientName, :recipientPhone, :line1, :line2,
          :city, :state, :postal, :country, :carrier, :service, :tracking,
          :trackingUrl, COALESCE(:status, 'Pending'), COALESCE(:cost, 0), :shippedAt, :estimatedAt)
       RETURNING *`,
      {
        orderId,
        addressId: data.address_id ?? null,
        recipientName: data.recipient_name ?? null,
        recipientPhone: data.recipient_phone ?? null,
        line1: data.address_line_1 ?? null,
        line2: data.address_line_2 ?? null,
        city: data.city ?? null,
        state: data.state_region ?? null,
        postal: data.postal_code ?? null,
        country: data.country_code ?? "MX",
        carrier: data.carrier ?? null,
        service: data.service_level ?? null,
        tracking: data.tracking_number ?? null,
        trackingUrl: data.tracking_url ?? null,
        status: data.shipment_status,
        cost: data.shipping_cost,
        shippedAt: data.shipped_at ?? null,
        estimatedAt: data.estimated_delivery_at ?? null
      },
      transaction
    )
  );
  await context.audit?.({
    operation: "CREATE", resource: "shipments", recordId: row[0].id,
    description: `Envío creado para el pedido ${orderId}`, after: row[0]
  });
  return row[0];
}

async function update(id, data, actor, context) {
  const current = await getById(id, actor);
  await assertShipmentWrite(actor, { id: current.buyer_order_id });
  if (data.shipment_status && data.shipment_status !== current.shipment_status) {
    const allowed = TRANSITIONS[current.shipment_status] || [];
    if (!allowed.includes(data.shipment_status)) {
      throw errors.conflict(`Transición de envío no permitida: ${current.shipment_status} → ${data.shipment_status}`, { allowed });
    }
  }
  const allowedFields = [
    "address_id", "recipient_name", "recipient_phone", "address_line_1", "address_line_2",
    "city", "state_region", "postal_code", "country_code", "carrier", "service_level",
    "tracking_number", "tracking_url", "shipment_status", "shipping_cost", "shipped_at",
    "estimated_delivery_at", "delivered_at"
  ];
  const fields = [];
  const replacements = { id };
  let n = 0;
  for (const key of allowedFields) {
    if (data[key] !== undefined) {
      replacements[`v${n}`] = data[key];
      fields.push(`${key} = :v${n}`);
      n += 1;
    }
  }
  if (data.shipment_status === "Delivered" && data.delivered_at === undefined) {
    fields.push("delivered_at = now()");
  }
  if (data.shipment_status === "InTransit" && data.shipped_at === undefined) {
    fields.push("shipped_at = COALESCE(shipped_at, now())");
  }
  if (!fields.length) throw errors.badRequest("No hay campos para actualizar");

  const row = await withContext(
    { actorId: actor.id, actorRole: actor.role, requestId: context.requestId, clientIp: context.ip },
    (transaction) => query(
      `UPDATE tb_shipments SET ${fields.join(", ")} WHERE id = :id RETURNING *`,
      replacements,
      transaction
    )
  );
  await context.audit?.({
    operation: "UPDATE", resource: "shipments", recordId: id,
    description: `Envío actualizado`, before: current, after: row[0]
  });
  return row[0];
}

async function orderShipments(orderId, actor) {
  await ordersService.getById(orderId, actor, { includeItems: false });
  return query("SELECT * FROM tb_shipments WHERE buyer_order_id = :orderId ORDER BY id", { orderId });
}

module.exports = { list, getById, create, update, orderShipments, TRANSITIONS };
