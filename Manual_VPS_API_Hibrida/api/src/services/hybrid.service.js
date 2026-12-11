"use strict";

const { query } = require("../db/postgres");
const { errors } = require("../utils/errors");
const { pageParams, paged } = require("../utils/http");
const { assertSelfOrOperations, isElevated, isOperations } = require("./access");
const usersService = require("./users.service");
const productsService = require("./products.service");
const ordersService = require("./orders.service");
const reviewsService = require("./mongo/reviews.service");
const addressesService = require("./mongo/addresses.service");
const trackingService = require("./mongo/tracking.service");
const { getDb, isMongoReady, u3Documents } = require("../db/mongo");

// Referencias huérfanas: si un documento NoSQL apunta a un pedido o usuario
// que ya no existe en PostgreSQL, la lectura híbrida lo reporta como no
// disponible en lugar de romper la respuesta completa.
function mongoFailure() {
  return { unavailable: true, error: "No se pudo consultar MongoDB" };
}

async function profile(userId, actor) {
  assertSelfOrOperations(actor, userId);
  const [user, stats] = await Promise.all([
    usersService.getById(userId, actor),
    usersService.stats(userId)
  ]);

  let addresses;
  let reviews;
  try {
    addresses = await addressesService.listByUser(userId, actor);
  } catch (error) {
    addresses = mongoFailure(error);
  }
  try {
    reviews = await reviewsService.byUser(userId, actor);
  } catch (error) {
    reviews = mongoFailure(error);
  }

  const recentOrders = await query(
    `SELECT id, key, status_string, total_cost, creation_date
       FROM tb_orders WHERE user_id = :userId
      ORDER BY creation_date DESC LIMIT 5`,
    { userId }
  );

  return {
    engine: { identity: "postgresql", profile: "mongodb" },
    user,
    sql: { stats, recent_orders: recentOrders },
    nosql: { addresses, reviews },
    correlation: { note: "Una sola solicitud correlacionada por request_id en tb_logs y col_logs" }
  };
}

async function productDetail(productId, actor) {
  const product = await productsService.getById(productId);
  let reviews;
  let summary;
  try {
    [summary, reviews] = await Promise.all([
      reviewsService.summary(productId),
      reviewsService.recent(productId, 5)
    ]);
  } catch (error) {
    reviews = [];
    summary = mongoFailure(error);
  }
  return {
    engine: { catalog: "postgresql", reviews: "mongodb" },
    product,
    reviews: { summary, recent: reviews },
    aggregation: {
      collection: "col_products_reviews",
      pipeline: "match product_id + status, group by rating",
      index: "product_id_1_status_1"
    }
  };
}

async function orderDetail(orderId, actor) {
  const order = await ordersService.getById(orderId, actor);
  let tracking;
  try {
    tracking = await trackingService.byOrder(orderId, actor);
  } catch (error) {
    tracking = mongoFailure(error);
  }
  const operations = await query(
    `SELECT id, operation, status, sql_state, nosql_state, attempts, last_error, created_at, updated_at
       FROM tb_u3_hybrid_operations WHERE record_id = :recordId ORDER BY created_at DESC LIMIT 10`,
    { recordId: String(orderId) }
  );
  return {
    engine: { order: "postgresql", tracking: "mongodb" },
    order,
    tracking,
    hybrid_operations: operations
  };
}

async function listOperations(queryParams, actor) {
  if (!isOperations(actor)) throw errors.forbidden();
  const { page, limit } = pageParams(queryParams, 100);
  const offset = (page - 1) * limit;
  const clauses = [];
  const replacements = {};
  if (queryParams.status) {
    replacements.status = queryParams.status;
    clauses.push("status = :status");
  }
  if (queryParams.request_id) {
    replacements.requestId = queryParams.request_id;
    clauses.push("request_id = :requestId");
  }
  const where = clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
  const totalRows = await query(`SELECT count(*)::int AS total FROM tb_u3_hybrid_operations ${where}`, replacements);
  replacements.limitValue = limit;
  replacements.offsetValue = offset;
  const rows = await query(
    `SELECT * FROM tb_u3_hybrid_operations ${where}
      ORDER BY created_at DESC LIMIT :limitValue OFFSET :offsetValue`,
    replacements
  );
  return paged(rows, totalRows[0].total, { page, limit });
}

async function reconcile(id, actor, context) {
  if (!isElevated(actor)) throw errors.forbidden();
  const rows = await query("SELECT * FROM tb_u3_hybrid_operations WHERE id = :id", { id });
  if (!rows.length) throw errors.notFound("Operación híbrida no encontrada");
  const operation = rows[0];
  if (operation.status === "SYNCED") return { id, status: "SYNCED", already: true };
  const payload = operation.payload || {};
  if (!payload.order_id) throw errors.unprocessable("La operación no contiene order_id");

  try {
    const result = await ordersService.pendingTracking(Number(payload.order_id), actor, context);
    await query(
      `UPDATE tb_u3_hybrid_operations
          SET status = 'SYNCED', nosql_state = 'COMMITTED', attempts = attempts + 1,
              last_error = NULL, updated_at = now()
        WHERE id = :id`,
      { id }
    );
    return { id, status: "SYNCED", document_id: result.document._id, created: result.created };
  } catch (error) {
    await query(
      `UPDATE tb_u3_hybrid_operations
          SET status = 'FAILED', attempts = attempts + 1, last_error = :error, updated_at = now()
        WHERE id = :id`,
      { id, error: String(error.message).slice(0, 1000) }
    );
    throw errors.unavailable("No se pudo reconciliar la operación");
  }
}

function classifyReferences(total, operationalDocs, fields, sqlSetsAvailable, sqlSets) {
  let valid = 0;
  let invalid = 0;
  let unresolved = total - operationalDocs.length;
  for (const doc of operationalDocs) {
    if (!sqlSetsAvailable) {
      unresolved += 1;
      continue;
    }
    const matches = fields.map(({ documentField, sqlSet }) => {
      const value = doc[documentField];
      return Number.isSafeInteger(value) && sqlSets[sqlSet].has(value);
    });
    if (matches.every(Boolean)) valid += 1;
    else invalid += 1;
  }
  return { total, operational: operationalDocs.length, valid, invalid, unresolved, historical_preserved: total - operationalDocs.length };
}

async function consistency(actor) {
  if (!isOperations(actor)) throw errors.forbidden("La consulta de consistencia requiere admin, superadmin o support");

  let sqlSets = null;
  let sqlError = false;
  try {
    const [users, products, orders] = await Promise.all([
      query("SELECT id FROM tb_users"),
      query("SELECT id FROM tb_products"),
      query("SELECT id FROM tb_orders")
    ]);
    sqlSets = {
      users: new Set(users.map((row) => Number(row.id))),
      products: new Set(products.map((row) => Number(row.id))),
      orders: new Set(orders.map((row) => Number(row.id)))
    };
  } catch {
    sqlError = true;
  }

  if (!isMongoReady()) {
    return {
      status: "partial",
      scope: "U3 operational source fields only; historical records are preserved and not inferred across databases",
      sql: { available: !sqlError, error: sqlError ? "PostgreSQL U3 is unavailable" : undefined },
      mongodb: { available: false, error: "MongoDB U3 is unavailable" },
      references: { addresses: null, reviews: null, tracking: null }
    };
  }

  try {
    const db = getDb();
    const addressCollection = db.collection("col_users_adress");
    const reviewCollection = db.collection("col_products_reviews");
    const trackingCollection = db.collection("col_shipment_tracking");
    const [addressTotal, reviewTotal, trackingTotal, addresses, reviews, tracking] = await Promise.all([
      addressCollection.countDocuments({}),
      reviewCollection.countDocuments({}),
      trackingCollection.countDocuments({}),
      addressCollection.find(u3Documents, { projection: { _id: 0, user_id: 1 } }).toArray(),
      reviewCollection.find(u3Documents, { projection: { _id: 0, user_id: 1, product_id: 1 } }).toArray(),
      trackingCollection.find(u3Documents, { projection: { _id: 0, order_id: 1 } }).toArray()
    ]);

    const references = {
      addresses: classifyReferences(addressTotal, addresses, [
        { documentField: "user_id", sqlSet: "users" }
      ], !sqlError, sqlSets),
      reviews: classifyReferences(reviewTotal, reviews, [
        { documentField: "user_id", sqlSet: "users" },
        { documentField: "product_id", sqlSet: "products" }
      ], !sqlError, sqlSets),
      tracking: classifyReferences(trackingTotal, tracking, [
        // seller_order_id is intentionally not treated as an order_id.
        { documentField: "order_id", sqlSet: "orders" }
      ], !sqlError, sqlSets)
    };
    return {
      status: sqlError ? "partial" : "complete",
      generated_at: new Date().toISOString(),
      scope: "Only source=api/graphql/simulation/isolated_test documents are checked against U3. Other documents are counted as preserved historical/unresolved; seller_order_id is never inferred as order_id.",
      sql: { available: !sqlError, database: "ecommerce_u3", error: sqlError ? "PostgreSQL U3 is unavailable" : undefined },
      mongodb: { available: true, database: "db_test_u3" },
      references
    };
  } catch {
    return {
      status: "partial",
      generated_at: new Date().toISOString(),
      scope: "Historical documents are preserved; no cross-database identifier equivalence is inferred.",
      sql: { available: !sqlError, error: sqlError ? "PostgreSQL U3 is unavailable" : undefined },
      mongodb: { available: false, error: "MongoDB reference scan failed" },
      references: { addresses: null, reviews: null, tracking: null }
    };
  }
}

module.exports = { profile, productDetail, orderDetail, listOperations, reconcile, consistency, classifyReferences };
