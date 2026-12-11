"use strict";

const { query } = require("../db/postgres");
const { getDb, isMongoReady } = require("../db/mongo");
const { errors } = require("../utils/errors");
const { pageParams, paged } = require("../utils/http");
const { isElevated, isOperations } = require("./access");

function sqlFilter(filters) {
  const clauses = [];
  const replacements = {};
  if (filters.actor_id) {
    replacements.actorId = filters.actor_id;
    clauses.push("actor_id = :actorId");
  }
  if (filters.role) {
    replacements.role = filters.role;
    clauses.push("actor_role = :role");
  }
  if (filters.from) {
    replacements.from = new Date(filters.from);
    clauses.push("occurred_at >= :from");
  }
  if (filters.to) {
    replacements.to = new Date(filters.to);
    clauses.push("occurred_at <= :to");
  }
  if (filters.operation) {
    replacements.operation = String(filters.operation).toUpperCase();
    clauses.push("upper(operation) = :operation");
  }
  if (filters.outcome) {
    replacements.outcome = filters.outcome;
    clauses.push("outcome = :outcome");
  }
  if (filters.resource) {
    replacements.resource = filters.resource;
    clauses.push("resource = :resource");
  }
  if (filters.request_id) {
    replacements.requestId = filters.request_id;
    clauses.push("request_id = :requestId");
  }
  if (filters.engine) {
    replacements.engine = filters.engine;
    clauses.push("engine = :engine");
  }
  return { where: clauses.length ? `WHERE ${clauses.join(" AND ")}` : "", replacements };
}

function mapSql(row) {
  return {
    id: String(row.id),
    engine: row.engine || "postgresql",
    timestamp: row.occurred_at,
    operation: row.operation,
    actor_id: row.actor_id,
    role: row.actor_role,
    resource: row.resource || row.table_name,
    record_id: row.record_id,
    outcome: row.outcome,
    http_status: row.http_status,
    request_id: row.request_id,
    description: row.description,
    duration_ms: row.duration_ms,
    source: row.source,
    method: row.method,
    endpoint: row.endpoint
  };
}

async function sqlEvents(filters = {}) {
  if (!isOperations(filters.actor)) throw errors.forbidden();
  const { page, limit } = pageParams(filters, 100);
  const offset = (page - 1) * limit;
  const { where, replacements } = sqlFilter(filters);
  const sortColumn = filters.sort || "occurred_at";
  const sortOrder = filters.order === "asc" ? "ASC" : "DESC";
  if (!["occurred_at", "operation_date", "duration_ms", "http_status"].includes(sortColumn)) {
    throw errors.badRequest("sort no permitido");
  }
  const totalRows = await query(`SELECT count(*)::int AS total FROM tb_logs ${where}`, replacements);
  replacements.limitValue = limit;
  replacements.offsetValue = offset;
  const rows = await query(
    `SELECT id, table_name, operation, description, operation_date, request_id, actor_id,
            actor_role, occurred_at, engine, resource, record_id, method, endpoint,
            outcome, http_status, source, duration_ms
       FROM tb_logs
       ${where}
      ORDER BY ${sortColumn} ${sortOrder}, id DESC
      LIMIT :limitValue OFFSET :offsetValue`,
    replacements
  );
  return paged(rows.map(mapSql), totalRows[0].total, { page, limit });
}

function mongoFilter(filters) {
  const filter = {};
  if (filters.actor_id) filter.actor_id = Number(filters.actor_id);
  if (filters.role) filter.role = filters.role;
  if (filters.from || filters.to) {
    filter.timestamp = {};
    if (filters.from) filter.timestamp.$gte = new Date(filters.from);
    if (filters.to) filter.timestamp.$lte = new Date(filters.to);
  }
  if (filters.operation) {
    const op = String(filters.operation);
    const normalized = op.charAt(0).toUpperCase() + op.slice(1).toLowerCase();
    filter.operation = { $in: [op, op.toUpperCase(), normalized] };
  }
  if (filters.outcome) {
    const map = { SUCCESS: "success", DENIED: "denied", ERROR: "error", PENDING: "pending" };
    filter.operation_status = map[filters.outcome] || String(filters.outcome).toLowerCase();
  }
  if (filters.resource) {
    filter.$or = [{ collection: filters.resource }, { resource: filters.resource }];
  }
  if (filters.request_id) filter.request_id = filters.request_id;
  if (filters.engine && filters.engine !== "mongodb") {
    filter.engine = filters.engine;
  }
  return filter;
}

function mapMongo(row) {
  return {
    id: row._id,
    engine: "mongodb",
    timestamp: row.timestamp,
    operation: row.operation,
    actor_id: row.actor_id ?? null,
    role: row.role,
    resource: row.collection,
    record_id: row.document_id ?? row.record_id ?? null,
    outcome: String(row.operation_status || "success").toUpperCase(),
    http_status: row.http_status ?? null,
    request_id: row.request_id ?? null,
    description: row.description,
    duration_ms: row.duration_ms ?? null,
    source: row.source,
    method: row.method ?? null,
    endpoint: row.endpoint ?? null
  };
}

async function mongoEvents(filters = {}) {
  if (!isOperations(filters.actor)) throw errors.forbidden();
  const { page, limit } = pageParams(filters, 100);
  const offset = (page - 1) * limit;
  if (!isMongoReady()) {
    return { data: [], pagination: { page, limit, total: 0, pages: 0 }, unavailable: true };
  }
  const col = getDb().collection("col_logs");
  const filter = mongoFilter(filters);
  const sortColumn = filters.sort === "duration_ms" ? "duration_ms" : "timestamp";
  const sortOrder = filters.order === "asc" ? 1 : -1;
  const [rows, total] = await Promise.all([
    col.find(filter).sort({ [sortColumn]: sortOrder, _id: 1 }).skip(offset).limit(limit).toArray(),
    col.countDocuments(filter)
  ]);
  return paged(rows.map(mapMongo), total, { page, limit });
}

async function combined(filters = {}) {
  if (!isOperations(filters.actor)) throw errors.forbidden();
  const { page, limit } = pageParams(filters, 100);
  const offset = (page - 1) * limit;
  const fetch = Math.min(Math.max(page * limit, limit), 500);

  const sqlFilterSpec = { ...filters, page: 1, limit: Math.min(fetch, 100) };
  const [sql, mongo] = await Promise.all([
    sqlEvents(sqlFilterSpec),
    mongoEvents({ ...sqlFilterSpec, page: 1, limit: Math.min(fetch, 100) })
  ]);
  const merged = [...sql.data, ...mongo.data].sort((a, b) => {
    const diff = new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime();
    return filters.order === "asc" ? -diff : diff;
  });
  const total = sql.pagination.total + mongo.pagination.total;
  return paged(merged.slice(offset, offset + limit), total, { page, limit });
}

async function byRequest(requestId, actor) {
  if (!isOperations(actor)) throw errors.forbidden();
  const sqlRows = await query(
    `SELECT id, table_name, operation, description, operation_date, request_id, actor_id, actor_role,
            occurred_at, engine, resource, record_id, method, endpoint, outcome, http_status, source, duration_ms
       FROM tb_logs WHERE request_id = :requestId ORDER BY occurred_at, id`,
    { requestId }
  );
  let mongoRows = [];
  let unavailable = false;
  if (isMongoReady()) {
    mongoRows = await getDb().collection("col_logs")
      .find({ request_id: requestId })
      .sort({ timestamp: 1, _id: 1 })
      .toArray();
  } else {
    unavailable = true;
  }
  const events = [...sqlRows.map(mapSql), ...mongoRows.map(mapMongo)]
    .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());
  return {
    request_id: requestId,
    events,
    summary: {
      events: events.length,
      sql: sqlRows.length,
      nosql: mongoRows.length,
      engines: [...new Set(events.map((event) => event.engine))],
      actors: [...new Set(events.map((event) => event.role).filter(Boolean))]
    },
    mongo_unavailable: unavailable || undefined
  };
}

async function statistics(filters = {}, actor) {
  if (!isOperations(actor)) throw errors.forbidden();
  const { where, replacements } = sqlFilter(filters);
  const [byRole, byOperation, byEngine, byOutcome, byDay, totalRows] = await Promise.all([
    query(`SELECT COALESCE(actor_role,'not_registered') AS role, count(*)::int AS total FROM tb_logs ${where} GROUP BY actor_role ORDER BY total DESC`, replacements),
    query(`SELECT operation, count(*)::int AS total FROM tb_logs ${where} GROUP BY operation ORDER BY total DESC`, replacements),
    query(`SELECT COALESCE(engine,'desconocido') AS engine, count(*)::int AS total FROM tb_logs ${where} GROUP BY engine ORDER BY total DESC`, replacements),
    query(`SELECT outcome, count(*)::int AS total FROM tb_logs ${where} GROUP BY outcome ORDER BY total DESC`, replacements),
    query(`SELECT to_char(date_trunc('day', occurred_at), 'YYYY-MM-DD') AS day, count(*)::int AS total FROM tb_logs ${where} GROUP BY 1 ORDER BY 1 DESC LIMIT 30`, replacements),
    query(`SELECT count(*)::int AS total FROM tb_logs ${where}`, replacements)
  ]);

  let mongo = { total: 0, by_collection: [], by_operation: [], by_outcome: [], unavailable: false };
  if (isMongoReady()) {
    const col = getDb().collection("col_logs");
    const filter = mongoFilter(filters);
    const [total, byCollection, byOperationMongo, byOutcomeMongo] = await Promise.all([
      col.countDocuments(filter),
      col.aggregate([{ $match: filter }, { $group: { _id: "$collection", total: { $sum: 1 } } }, { $sort: { total: -1 } }]).toArray(),
      col.aggregate([{ $match: filter }, { $group: { _id: "$operation", total: { $sum: 1 } } }, { $sort: { total: -1 } }]).toArray(),
      col.aggregate([{ $match: filter }, { $group: { _id: "$operation_status", total: { $sum: 1 } } }, { $sort: { total: -1 } }]).toArray()
    ]);
    mongo = {
      total,
      by_collection: byCollection.map((row) => ({ collection: row._id, total: row.total })),
      by_operation: byOperationMongo.map((row) => ({ operation: row._id, total: row.total })),
      by_outcome: byOutcomeMongo.map((row) => ({ outcome: row._id, total: row.total }))
    };
  } else {
    mongo.unavailable = true;
  }

  return {
    filters,
    sql: {
      total: totalRows[0].total,
      by_role: byRole,
      by_operation: byOperation,
      by_engine: byEngine,
      by_outcome: byOutcome,
      by_day: byDay
    },
    nosql: mongo,
    combined_total: totalRows[0].total + mongo.total
  };
}

module.exports = { sqlEvents, mongoEvents, combined, byRequest, statistics, sqlFilter, mongoFilter };
