"use strict";

const { randomUUID } = require("node:crypto");
const { getDb, isMongoReady, u3Documents } = require("../../db/mongo");
const { errors } = require("../../utils/errors");
const { pageParams, paged } = require("../../utils/http");
const { isElevated, isOperations } = require("../access");
const audit = require("../../audit/service");
const { query } = require("../../db/postgres");
const ordersService = require("../orders.service");

const STATUS_TO_ORDER = {
  pending: "Pending",
  preparing: "Preparing",
  in_transit: "Sent",
  delivered: "Delivered",
  canceled: "Canceled",
  returned: "Returned"
};

function assertMongo() {
  if (!isMongoReady()) throw errors.unavailable("MongoDB no está disponible");
}

function collection() {
  assertMongo();
  return getDb().collection("col_shipment_tracking");
}

async function loadOrder(orderId) {
  const order = await ordersService.findOrder(orderId);
  if (!order) throw errors.notFound("Pedido no encontrado");
  return order;
}

async function assertWrite(actor, order) {
  if (!actor) throw errors.unauthorized();
  if (isElevated(actor) || actor.role === "support") return;
  if (actor.role === "seller") {
    const rows = await query(
      "SELECT 1 FROM tbd_order_items WHERE buyer_order_id = :orderId AND provider_id = :userId LIMIT 1",
      { orderId: order.id, userId: actor.id }
    );
    if (rows.length) return;
  }
  throw errors.forbidden("Solo el vendedor del pedido o administración puede modificar el seguimiento");
}

function sortEvents(events) {
  return [...events].sort((a, b) => a.sequence_no - b.sequence_no);
}

function validateEvents(events) {
  let lastSequence = 0;
  let lastDate = 0;
  for (const event of events) {
    if (event.sequence_no <= lastSequence) throw errors.unprocessable("sequence_no debe ser creciente y único");
    const time = new Date(event.occurred_at).getTime();
    if (Number.isNaN(time) || time < lastDate) throw errors.unprocessable("occurred_at debe ser cronológico");
    lastSequence = event.sequence_no;
    lastDate = time;
  }
  return sortEvents(events);
}

async function list(orderId, queryParams, actor) {
  const order = await loadOrder(orderId);
  await ordersService.assertOrderAccess(actor, order);
  assertMongo();
  const { page, limit } = pageParams(queryParams, 100);
  const offset = (page - 1) * limit;
  const filter = { ...u3Documents, order_id: Number(orderId) };
  if (queryParams.status) filter.status = queryParams.status;
  const col = collection();
  const [rows, total] = await Promise.all([
    col.find(filter).sort({ creation_date: -1, _id: 1 }).skip(offset).limit(limit).toArray(),
    col.countDocuments(filter)
  ]);
  return paged(rows, total, { page, limit });
}

async function getById(orderId, id, actor) {
  const order = await loadOrder(orderId);
  await ordersService.assertOrderAccess(actor, order);
  assertMongo();
  const doc = await collection().findOne({ ...u3Documents, order_id: Number(orderId), $or: [{ _id: id }, { shipment_id: id }] });
  if (!doc) throw errors.notFound("Seguimiento no encontrado");
  return doc;
}

async function create(orderId, data, actor, context) {
  const order = await loadOrder(orderId);
  await assertWrite(actor, order);
  assertMongo();

  const existing = await collection().findOne({ ...u3Documents, order_id: Number(orderId), status: { $ne: "canceled" } });
  if (existing) throw errors.conflict("El pedido ya tiene un seguimiento activo", { tracking_document_id: existing._id });

  const items = await ordersService.itemsOf(orderId);
  const sellerUserId = items[0]?.provider_id ?? null;
  const now = new Date();
  const events = data.events?.length ? data.events : [{
    sequence_no: 1,
    occurred_at: now,
    status: data.status || "pending",
    description: "Seguimiento creado"
  }];
  const doc = {
    _id: randomUUID(),
    shipment_id: data.shipment_id || `SHIP-${orderId}-${randomUUID().slice(0, 8)}`,
    order_id: Number(orderId),
    seller_user_id: sellerUserId,
    tracking_number: data.tracking_number,
    carrier: data.carrier,
    package_no: data.package_no || 1,
    simulation_only: Boolean(data.simulation_only),
    order_status: STATUS_TO_ORDER[data.status || "pending"],
    status: data.status || "pending",
    estimated_delivery: data.estimated_delivery || null,
    events: validateEvents(events),
    source: "api",
    demo: false,
    creation_date: now,
    last_update: now
  };
  await collection().insertOne(doc);
  await query(
    `UPDATE tb_orders
        SET tracking_document_id = :documentId, hybrid_status = 'SYNCED', last_update = now()
      WHERE id = :id`,
    { id: orderId, documentId: doc._id }
  );
  await audit.recordMongoEvent({
    requestId: context.requestId, actorId: actor.id, actorRole: actor.role, actorEmail: actor.email,
    ip: context.ip, operation: "Create", collection: "col_shipment_tracking", recordId: doc._id,
    description: `Seguimiento creado para el pedido ${orderId}`, after: doc
  });
  return doc;
}

async function update(orderId, id, data, actor, context) {
  const order = await loadOrder(orderId);
  await assertWrite(actor, order);
  assertMongo();
  const current = await collection().findOne({ ...u3Documents, order_id: Number(orderId), $or: [{ _id: id }, { shipment_id: id }] });
  if (!current) throw errors.notFound("Seguimiento no encontrado");

  const changes = { last_update: new Date() };
  for (const key of ["carrier", "tracking_number", "estimated_delivery", "package_no"]) {
    if (data[key] !== undefined) changes[key] = data[key];
  }
  let events = current.events || [];
  if (data.event) {
    const last = events.length ? events[events.length - 1] : null;
    if (last && data.event.sequence_no <= last.sequence_no) {
      throw errors.conflict("sequence_no debe ser mayor al último evento", { last_sequence: last.sequence_no });
    }
    if (last && new Date(data.event.occurred_at).getTime() < new Date(last.occurred_at).getTime()) {
      throw errors.conflict("occurred_at no puede ser anterior al último evento");
    }
    events = [...events, data.event];
  }
  if (data.status) {
    changes.status = data.status;
    changes.order_status = STATUS_TO_ORDER[data.status];
    const lastStatus = events.length ? events[events.length - 1].status : current.status;
    if (!data.event && lastStatus !== data.status) {
      events = [...events, {
        sequence_no: (events.length ? events[events.length - 1].sequence_no : 0) + 1,
        occurred_at: new Date(),
        status: data.status,
        description: `Estado actualizado a ${data.status}`
      }];
    }
  }
  changes.events = validateEvents(events);

  const result = await collection().findOneAndUpdate(
    { _id: current._id },
    { $set: changes },
    { returnDocument: "after" }
  );
  const after = result.value || result;
  await query(
    "UPDATE tb_orders SET hybrid_status = 'SYNCED', last_update = now() WHERE id = :id",
    { id: orderId }
  );
  await audit.recordMongoEvent({
    requestId: context.requestId, actorId: actor.id, actorRole: actor.role, actorEmail: actor.email,
    ip: context.ip, operation: "Update", collection: "col_shipment_tracking", recordId: current._id,
    description: `Evento de seguimiento agregado al pedido ${orderId}`, before: current, after
  });
  return after;
}

async function remove(orderId, id, actor, context) {
  if (!isElevated(actor)) throw errors.forbidden("Solo administración puede eliminar un seguimiento");
  const order = await loadOrder(orderId);
  assertMongo();
  const current = await collection().findOne({ ...u3Documents, order_id: Number(orderId), $or: [{ _id: id }, { shipment_id: id }] });
  if (!current) throw errors.notFound("Seguimiento no encontrado");
  await collection().deleteOne({ _id: current._id });
  await audit.recordMongoEvent({
    requestId: context.requestId, actorId: actor.id, actorRole: actor.role, actorEmail: actor.email,
    ip: context.ip, operation: "Delete", collection: "col_shipment_tracking", recordId: current._id,
    description: `Corrección autorizada: seguimiento eliminado del pedido ${orderId}`, before: current
  });
  return { id: current._id, deleted: true, mode: "hard_delete_authorized" };
}

async function byOrder(orderId, actor, { limit = 20 } = {}) {
  const order = await loadOrder(orderId);
  await ordersService.assertOrderAccess(actor, order);
  if (!isMongoReady()) return { data: [], unavailable: true };
  const rows = await collection()
    .find({ ...u3Documents, order_id: Number(orderId) })
    .sort({ creation_date: -1 })
    .limit(limit)
    .toArray();
  return { data: rows };
}

module.exports = { list, getById, create, update, remove, byOrder, STATUS_TO_ORDER };
