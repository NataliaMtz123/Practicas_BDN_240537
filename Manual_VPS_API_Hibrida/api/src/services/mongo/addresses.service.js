"use strict";

const { randomUUID } = require("node:crypto");
const { getDb, isMongoReady, u3Documents } = require("../../db/mongo");
const { errors } = require("../../utils/errors");
const { pageParams, paged } = require("../../utils/http");
const { assertSelfOrOperations, isElevated, isOperations } = require("../access");
const audit = require("../../audit/service");
const { query } = require("../../db/postgres");

function assertMongo() {
  if (!isMongoReady()) throw errors.unavailable("MongoDB no está disponible");
}

function collection() {
  assertMongo();
  return getDb().collection("col_users_adress");
}

function buildFilter(userId, queryParams) {
  const filter = { ...u3Documents, user_id: Number(userId) };
  if (queryParams.status !== undefined) {
    filter.status = String(queryParams.status) === "true" || queryParams.status === true;
  } else if (!queryParams.include_inactive) {
    filter.status = true;
  }
  if (queryParams.city) filter.city = String(queryParams.city).slice(0, 120);
  if (queryParams.state) filter.state = String(queryParams.state).slice(0, 120);
  if (queryParams.postal_code) filter.postal_code = String(queryParams.postal_code);
  if (queryParams.q) {
    const term = String(queryParams.q).slice(0, 80).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const rx = new RegExp(term, "i");
    filter.$or = [{ street: rx }, { neighborhood: rx }, { city: rx }, { state: rx }];
  }
  return filter;
}

async function list(userId, queryParams, actor) {
  assertSelfOrOperations(actor, userId);
  assertMongo();
  const { page, limit, skip } = { ...pageParams(queryParams, 100), skip: 0 };
  const offset = (page - 1) * limit;
  const filter = buildFilter(userId, queryParams);
  const col = collection();
  const [rows, total] = await Promise.all([
    col.find(filter).sort({ creation_date: -1, _id: 1 }).skip(offset).limit(limit).toArray(),
    col.countDocuments(filter)
  ]);
  return paged(rows, total, { page, limit });
}

async function getById(userId, id, actor) {
  assertSelfOrOperations(actor, userId);
  assertMongo();
  const doc = await collection().findOne({
    ...u3Documents,
    user_id: Number(userId),
    $or: [{ _id: id }, { address_id: id }]
  });
  if (!doc) throw errors.notFound("Domicilio NoSQL no encontrado");
  return doc;
}

async function create(userId, data, actor, context) {
  assertSelfOrOperations(actor, userId);
  const user = await query("SELECT id FROM tb_users WHERE id = :id AND status = true", { id: userId });
  if (!user.length) throw errors.notFound("El usuario SQL no existe o está inactivo");
  assertMongo();

  const addressId = data.address_id || `ADR-${randomUUID()}`;
  const duplicate = await collection().findOne({ address_id: addressId });
  if (duplicate) throw errors.conflict("address_id ya existe");

  const now = new Date();
  const doc = {
    _id: randomUUID(),
    user_id: Number(userId),
    address_id: addressId,
    street: data.street,
    exterior_number: data.exterior_number,
    interior_number: data.interior_number ?? null,
    neighborhood: data.neighborhood,
    city: data.city,
    state: data.state,
    postal_code: data.postal_code,
    country: "MX",
    status: data.status ?? true,
    source: "api",
    demo: false,
    creation_date: now,
    last_update: now
  };
  await collection().insertOne(doc);
  await audit.recordMongoEvent({
    requestId: context.requestId, actorId: actor.id, actorRole: actor.role, actorEmail: actor.email,
    ip: context.ip, operation: "Create", collection: "col_users_adress", recordId: doc._id,
    description: `Domicilio NoSQL creado para el usuario ${userId}`, after: doc
  });
  return doc;
}

async function update(userId, id, data, actor, context) {
  assertSelfOrOperations(actor, userId);
  assertMongo();
  const current = await getById(userId, id, actor);
  const allowed = [
    "street", "exterior_number", "interior_number", "neighborhood",
    "city", "state", "postal_code", "country", "status"
  ];
  const changes = {};
  for (const key of allowed) {
    if (data[key] !== undefined) changes[key] = data[key];
  }
  if (data.address_id && data.address_id !== current.address_id) {
    const duplicate = await collection().findOne({ address_id: data.address_id });
    if (duplicate) throw errors.conflict("address_id ya existe");
    changes.address_id = data.address_id;
  }
  if (!Object.keys(changes).length) throw errors.badRequest("No hay campos para actualizar");
  changes.last_update = new Date();

  const result = await collection().findOneAndUpdate(
    { _id: current._id },
    { $set: changes },
    { returnDocument: "after" }
  );
  const after = result.value || result;
  await audit.recordMongoEvent({
    requestId: context.requestId, actorId: actor.id, actorRole: actor.role, actorEmail: actor.email,
    ip: context.ip, operation: "Update", collection: "col_users_adress", recordId: current._id,
    description: `Domicilio NoSQL actualizado`, before: current, after
  });
  return after;
}

async function remove(userId, id, actor, context) {
  assertSelfOrOperations(actor, userId);
  assertMongo();
  const current = await getById(userId, id, actor);
  const result = await collection().findOneAndUpdate(
    { _id: current._id },
    { $set: { status: false, last_update: new Date() } },
    { returnDocument: "after" }
  );
  await audit.recordMongoEvent({
    requestId: context.requestId, actorId: actor.id, actorRole: actor.role, actorEmail: actor.email,
    ip: context.ip, operation: "Delete", collection: "col_users_adress", recordId: current._id,
    description: "Baja lógica de domicilio NoSQL; pedidos históricos intactos",
    before: current, after: result.value || result
  });
  return { id: current._id, deleted: true, mode: "soft_delete" };
}

async function listByUser(userId, actor, { limit = 20 } = {}) {
  assertSelfOrOperations(actor, userId);
  if (!isMongoReady()) return { data: [], unavailable: true };
  const rows = await collection()
    .find({ ...u3Documents, user_id: Number(userId), status: true })
    .sort({ creation_date: -1 })
    .limit(limit)
    .toArray();
  return { data: rows };
}

module.exports = { list, getById, create, update, remove, listByUser };
