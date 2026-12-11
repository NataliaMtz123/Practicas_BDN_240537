"use strict";

const { randomUUID } = require("node:crypto");
const { getDb, isMongoReady, u3Documents } = require("../../db/mongo");
const { errors } = require("../../utils/errors");
const { pageParams, paged } = require("../../utils/http");
const { isElevated, isOperations } = require("../access");
const audit = require("../../audit/service");
const { query } = require("../../db/postgres");

function assertMongo() {
  if (!isMongoReady()) throw errors.unavailable("MongoDB no está disponible");
}

function collection() {
  assertMongo();
  return getDb().collection("col_products_reviews");
}

function baseFilter(productId, queryParams, actor) {
  const filter = { ...u3Documents, product_id: Number(productId) };
  const elevated = isElevated(actor) || actor?.role === "support";
  if (queryParams.status !== undefined && elevated) {
    filter.status = String(queryParams.status) === "true" || queryParams.status === true;
  } else {
    filter.status = true;
  }
  if (queryParams.rating) filter.rating = Number(queryParams.rating);
  if (queryParams.verified_purchase !== undefined) {
    filter.verified_purchase = String(queryParams.verified_purchase) === "true";
  }
  if (queryParams.q) {
    const term = String(queryParams.q).slice(0, 80).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.comment = new RegExp(term, "i");
  }
  return filter;
}

async function productExists(productId) {
  const rows = await query("SELECT id, sku, status FROM tb_products WHERE id = :id", { id: productId });
  if (!rows.length) throw errors.notFound("Producto no encontrado");
  return rows[0];
}

async function list(productId, queryParams, actor) {
  assertMongo();
  await productExists(productId);
  const { page, limit } = pageParams(queryParams, 100);
  const offset = (page - 1) * limit;
  const filter = baseFilter(productId, queryParams, actor);
  const sort = queryParams.sort === "rating" ? { rating: -1, creation_date: -1 } : { creation_date: -1, _id: 1 };
  const col = collection();
  const [rows, total] = await Promise.all([
    col.find(filter).sort(sort).skip(offset).limit(limit).toArray(),
    col.countDocuments(filter)
  ]);
  return paged(rows, total, { page, limit });
}

async function getById(productId, id, actor, { includeInactive = false } = {}) {
  assertMongo();
  const filter = {
    ...u3Documents,
    product_id: Number(productId),
    $or: [{ _id: id }, { review_id: id }]
  };
  if (!includeInactive && !(isElevated(actor) || actor?.role === "support")) filter.status = true;
  const doc = await collection().findOne(filter);
  if (!doc) throw errors.notFound("Reseña no encontrada");
  return doc;
}

async function hasPurchased(userId, productId) {
  const rows = await query(
    `SELECT 1
       FROM tbd_order_items i
       JOIN tb_orders o ON o.id = i.buyer_order_id
      WHERE i.product_id = :productId
        AND o.user_id = :userId
        AND o.status_string IN ('Payed','Sended','Delivered','Attended')
      LIMIT 1`,
    { userId, productId }
  );
  return rows.length > 0;
}

async function providerFor(productId) {
  const rows = await query(
    `SELECT user_id FROM tbd_products_users_providers
      WHERE product_id = :productId AND status = true
      ORDER BY CASE type_ownership WHEN 'Owner' THEN 0 ELSE 1 END LIMIT 1`,
    { productId }
  );
  return rows[0]?.user_id ?? null;
}

async function create(productId, data, actor, context) {
  if (!actor) throw errors.unauthorized();
  if (!["buyer", "common"].includes(actor.role)) {
    throw errors.forbidden("Solo compradores registrados pueden publicar reseñas");
  }
  const product = await productExists(productId);
  if (!product.status) throw errors.unprocessable("El producto está inactivo");
  assertMongo();
  const duplicate = await collection().findOne({ ...u3Documents, product_id: Number(productId), user_id: Number(actor.id), status: true });
  if (duplicate) throw errors.conflict("Ya existe una reseña activa de este usuario para el producto");

  const sellerUserId = await providerFor(productId);
  if (sellerUserId && Number(sellerUserId) === Number(actor.id)) {
    throw errors.forbidden("El vendedor no puede reseñar su propio producto");
  }
  const verified = await hasPurchased(actor.id, productId);
  const now = new Date();
  const doc = {
    _id: randomUUID(),
    review_id: `REV-${randomUUID()}`,
    user_id: Number(actor.id),
    product_id: Number(productId),
    product_sku: product.sku,
    seller_user_id: sellerUserId,
    rating: data.rating,
    comment: data.comment || "",
    verified_purchase: verified,
    status: data.status ?? true,
    source: "api",
    demo: false,
    creation_date: now,
    last_update: now
  };
  await collection().insertOne(doc);
  await audit.recordMongoEvent({
    requestId: context.requestId, actorId: actor.id, actorRole: actor.role, actorEmail: actor.email,
    ip: context.ip, operation: "Create", collection: "col_products_reviews", recordId: doc._id,
    description: `Reseña creada para el producto ${productId}`, after: doc
  });
  return doc;
}

async function update(productId, id, data, actor, context) {
  if (!actor) throw errors.unauthorized();
  const current = await getById(productId, id, actor, { includeInactive: true });
  const owner = Number(current.user_id) === Number(actor.id);
  const moderator = isElevated(actor) || actor.role === "support";
  if (!owner && !moderator) throw errors.forbidden("Solo el autor o un moderador puede editar la reseña");
  if (!owner && data.rating !== undefined) throw errors.forbidden("El moderador no altera la calificación del autor");
  if (data.status !== undefined && !moderator) throw errors.forbidden("Solo un moderador cambia la visibilidad");

  const changes = {};
  if (data.rating !== undefined) changes.rating = data.rating;
  if (data.comment !== undefined) changes.comment = data.comment;
  if (data.status !== undefined) changes.status = data.status;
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
    ip: context.ip, operation: "Update", collection: "col_products_reviews", recordId: current._id,
    description: `Reseña actualizada`, before: current, after
  });
  return after;
}

async function remove(productId, id, actor, context) {
  if (!actor) throw errors.unauthorized();
  const current = await getById(productId, id, actor, { includeInactive: true });
  const owner = Number(current.user_id) === Number(actor.id);
  if (!owner && !isElevated(actor) && actor.role !== "support") {
    throw errors.forbidden("Solo el autor o un moderador puede desactivar la reseña");
  }
  const result = await collection().findOneAndUpdate(
    { _id: current._id },
    { $set: { status: false, last_update: new Date() } },
    { returnDocument: "after" }
  );
  await audit.recordMongoEvent({
    requestId: context.requestId, actorId: actor.id, actorRole: actor.role, actorEmail: actor.email,
    ip: context.ip, operation: "Delete", collection: "col_products_reviews", recordId: current._id,
    description: "Baja lógica de reseña", before: current, after: result.value || result
  });
  return { id: current._id, deleted: true, mode: "soft_delete" };
}

async function summary(productId) {
  if (!isMongoReady()) return { count: 0, average: null, histogram: {}, unavailable: true };
  const rows = await collection().aggregate([
    { $match: { ...u3Documents, product_id: Number(productId), status: true } },
    {
      $group: {
        _id: "$rating",
        count: { $sum: 1 }
      }
    }
  ]).toArray();
  const histogram = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let total = 0;
  let sum = 0;
  for (const row of rows) {
    histogram[row._id] = row.count;
    total += row.count;
    sum += row._id * row.count;
  }
  return {
    count: total,
    average: total ? Number((sum / total).toFixed(2)) : null,
    histogram
  };
}

async function recent(productId, limit = 5) {
  if (!isMongoReady()) return [];
  return collection()
    .find({ ...u3Documents, product_id: Number(productId), status: true })
    .sort({ creation_date: -1 })
    .limit(limit)
    .toArray();
}

async function byUser(userId, actor) {
  if (!isMongoReady()) return { count: 0, average: null, unavailable: true };
  const rows = await collection().aggregate([
    { $match: { ...u3Documents, user_id: Number(userId), status: true } },
    { $group: { _id: null, count: { $sum: 1 }, average: { $avg: "$rating" } } }
  ]).toArray();
  return rows[0] ? { count: rows[0].count, average: Number(rows[0].average.toFixed(2)) } : { count: 0, average: null };
}

module.exports = { list, getById, create, update, remove, summary, recent, byUser, hasPurchased };
