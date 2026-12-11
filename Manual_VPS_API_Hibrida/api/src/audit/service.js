"use strict";

const path = require("node:path");
const { randomUUID } = require("node:crypto");
const { query } = require("../db/postgres");
const config = require("../config/env");
const { getDb, isMongoReady } = require("../db/mongo");
const { normalizeIp } = require("../utils/http");
const { elapsedMs } = require("../middlewares/request-context");
const { appendDurable } = require("./fallback");

const FALLBACK_DIR = path.resolve(__dirname, "../../logs");
const SQL_FALLBACK = path.join(FALLBACK_DIR, "audit-sql-fallback.jsonl");
const MONGO_FALLBACK = path.join(FALLBACK_DIR, "audit-mongo-fallback.jsonl");

const SENSITIVE = new Set([
  "password", "password_hash", "legacy_password_md5", "password_algo",
  "authorization", "token", "jwt", "secret", "api_key", "card_number",
  "cvv", "cvc", "pin", "provider_method_ref", "provider_reference"
]);

function redact(value, depth = 0) {
  if (value == null) return value;
  if (depth > 6) return "***";
  if (Array.isArray(value)) return value.map((item) => redact(item, depth + 1));
  if (typeof value !== "object") return value;
  if (value instanceof Date) return value.toISOString();
  const out = {};
  for (const [key, val] of Object.entries(value)) {
    out[key] = SENSITIVE.has(key.toLowerCase()) ? "***" : redact(val, depth + 1);
  }
  return out;
}

function resourceFromPath(req) {
  const base = req.baseUrl || "";
  const rest = (req.originalUrl || "").split("?")[0].slice(base.length);
  const segment = rest.split("/").filter(Boolean)[0] || "root";
  return segment;
}

function operationFor(req, override) {
  if (override) return override;
  switch (req.method) {
    case "POST": return "CREATE";
    case "PUT":
    case "PATCH": return "UPDATE";
    case "DELETE": return "DELETE";
    default: return "READ";
  }
}

async function writeFallback(file, payload) {
  try {
    await appendDurable(FALLBACK_DIR, file, payload);
  } catch (error) {
    console.error("Fallback de auditor?a no disponible:", error.code || "WRITE_FAILED");
  }
}

async function recordSqlEvent(event) {
  if (!config.audit.enabled) return;
  const payload = {
    event_id: event.eventId || randomUUID(),
    table_name: event.resource || "api",
    operation: event.operation || "READ",
    db_users: "api",
    description: String(event.description || "Evento API").slice(0, 1000),
    request_id: event.requestId || null,
    job_id: event.jobId || null,
    actor_id: event.actorId ?? null,
    actor_role: event.actorRole || "not_registered",
    ip: normalizeIp(event.ip),
    engine: event.engine || "api",
    resource: event.resource || null,
    record_id: event.recordId == null ? null : String(event.recordId),
    method: event.method || null,
    endpoint: event.endpoint || null,
    before_state: event.before ? redact(event.before) : null,
    after_state: event.after ? redact(event.after) : null,
    outcome: event.outcome || "SUCCESS",
    http_status: event.httpStatus || null,
    source: event.source || "api",
    duration_ms: event.durationMs ?? null
  };

  try {
    await query(
      `INSERT INTO tb_logs (
         event_id, table_name, operation, db_users, description, operation_status,
         request_id, job_id, actor_id, actor_role, occurred_at, ip, engine,
         resource, record_id, method, endpoint, before_state, after_state,
         outcome, http_status, source, duration_ms
       ) VALUES (
         CAST(:event_id AS uuid), :table_name, :operation, :db_users, :description, :operation_status,
         :request_id, :job_id, :actor_id, :actor_role, now(), :ip, :engine,
         :resource, :record_id, :method, :endpoint,
         CAST(:before_state AS jsonb), CAST(:after_state AS jsonb),
         :outcome, :http_status, :source, :duration_ms
       ) ON CONFLICT (event_id) DO NOTHING`,
      {
        ...payload,
        operation_status: payload.outcome === "SUCCESS",
        before_state: payload.before_state == null ? null : JSON.stringify(payload.before_state),
        after_state: payload.after_state == null ? null : JSON.stringify(payload.after_state)
      }
    );
  } catch (error) {
    // Si PostgreSQL no está disponible, se conserva un registro durable local.
    await writeFallback(SQL_FALLBACK, { ...payload, error: "SQL_AUDIT_WRITE_FAILED", at: new Date().toISOString() });
  }
}

async function recordMongoEvent(event) {
  if (!config.audit.enabled) return;
  const doc = {
    _id: event.eventId || randomUUID(),
    timestamp: new Date(),
    source: "api",
    operation: event.operation || "Read",
    authenticated_user: event.actorEmail || (event.actorId ? String(event.actorId) : "anonymous"),
    role: event.actorRole || "not_registered",
    source_ip: normalizeIp(event.ip),
    collection: event.collection,
    document_id: event.recordId == null ? null : String(event.recordId),
    description: String(event.description || "Operación NoSQL").slice(0, 240),
    operation_status: event.status || "success",
    previous_data: event.before ? redact(event.before) : null,
    new_data: event.after ? redact(event.after) : null,
    request_id: event.requestId || null,
    job_id: event.jobId || null,
    actor_id: event.actorId ?? null,
    actor_role: event.actorRole || "not_registered",
    engine: "mongodb",
    resource: event.collection,
    record_id: event.recordId == null ? null : String(event.recordId),
    method: event.method || null,
    endpoint: event.endpoint || null,
    outcome: event.outcome || "SUCCESS",
    http_status: event.httpStatus || null,
    duration_ms: event.durationMs ?? null
  };

  try {
    if (!isMongoReady()) throw new Error("MongoDB no está disponible");
    await getDb().collection("col_logs").insertOne(doc);
  } catch (error) {
    await writeFallback(MONGO_FALLBACK, { ...doc, error: "MONGO_AUDIT_WRITE_FAILED" });
  }
}

async function recordRequestEvent({ req, operation, outcome = "SUCCESS", httpStatus, description, durationMs, before, after, recordId }) {
  if (!req || !config.audit.enabled) return;
  const actor = req.actor;
  await recordSqlEvent({
    requestId: req.requestId,
    actorId: actor?.id ?? null,
    actorRole: actor?.role || "not_registered",
    actorEmail: actor?.email,
    ip: req.clientIp,
    engine: "api",
    resource: resourceFromPath(req),
    recordId: recordId ?? req.params?.id ?? null,
    method: req.method,
    endpoint: req.originalUrl?.split("?")[0],
    operation: operationFor(req, operation),
    outcome,
    httpStatus: httpStatus ?? req.res?.statusCode,
    description: description || `${req.method} ${req.originalUrl?.split("?")[0]}`,
    durationMs: durationMs ?? elapsedMs(req),
    before,
    after,
    source: "api"
  });
}

function classifyHttpOutcome(statusCode) {
  if (statusCode === 202) return "PENDING";
  if (statusCode >= 500) return "ERROR";
  if (statusCode === 401 || statusCode === 403) return "DENIED";
  if (statusCode >= 400) return "ERROR";
  return "SUCCESS";
}

function requestAuditMiddleware(req, res, next) {
  if (!config.audit.enabled) return next();
  res.on("finish", () => {
    if (req.method === "OPTIONS") return;
    if (req.path === "/health" || req.path === "/ready") return;
    const outcome = classifyHttpOutcome(res.statusCode);
    const errorCode = res.locals?.auditErrorCode;
    const operation = res.locals?.auditOperation || (res.statusCode === 401 || res.statusCode === 403 ? "DENIED" : undefined);
    const baseDesc = `${req.method} ${req.originalUrl?.split("?")[0]} → ${res.statusCode}`;
    recordRequestEvent({
      req,
      operation,
      outcome,
      httpStatus: res.statusCode,
      description: errorCode ? `${baseDesc} (${errorCode})` : baseDesc,
      durationMs: elapsedMs(req)
    }).catch((error) => console.error("Auditoría de solicitud:", error.message));
  });
  next();
}

module.exports = {
  redact,
  classifyHttpOutcome,
  recordSqlEvent,
  recordMongoEvent,
  recordRequestEvent,
  requestAuditMiddleware,
  resourceFromPath
};
