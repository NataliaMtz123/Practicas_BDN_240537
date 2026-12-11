"use strict";

const path = require("node:path");
const { query, sequelize } = require("../src/db/postgres");
const { connectMongo, getDb, closeMongo } = require("../src/db/mongo");
const { replayFallbacks } = require("../src/audit/fallback");

const directory = path.resolve(__dirname, "../logs");
const sqlFile = path.join(directory, "audit-sql-fallback.jsonl");
const mongoFile = path.join(directory, "audit-mongo-fallback.jsonl");

function nullable(value) {
  return value === undefined ? null : value;
}

async function writeSql(event) {
  await query(
    `INSERT INTO tb_logs (
       event_id, table_name, operation, db_users, description, operation_status,
       request_id, job_id, actor_id, actor_role, occurred_at, ip, engine,
       resource, record_id, method, endpoint, before_state, after_state,
       outcome, http_status, source, duration_ms
     ) VALUES (
       CAST(:event_id AS uuid), :table_name, :operation, :db_users, :description,
       :operation_status, :request_id, CAST(:job_id AS uuid), :actor_id, :actor_role,
       CAST(:occurred_at AS timestamptz), CAST(:ip AS inet), :engine,
       :resource, :record_id, :method, :endpoint,
       CAST(:before_state AS jsonb), CAST(:after_state AS jsonb),
       :outcome, :http_status, :source, :duration_ms
     ) ON CONFLICT (event_id) DO NOTHING`,
    {
      event_id: event.event_id,
      table_name: event.table_name || event.resource || "api",
      operation: event.operation || "READ",
      db_users: event.db_users || "api",
      description: String(event.description || "Evento API (reprocesado)").slice(0, 1000),
      operation_status: (event.outcome || "ERROR") === "SUCCESS",
      request_id: nullable(event.request_id),
      job_id: nullable(event.job_id),
      actor_id: nullable(event.actor_id),
      actor_role: event.actor_role || "not_registered",
      occurred_at: event.occurred_at || event.at || new Date().toISOString(),
      ip: nullable(event.ip),
      engine: event.engine || "api",
      resource: nullable(event.resource),
      record_id: nullable(event.record_id),
      method: nullable(event.method),
      endpoint: nullable(event.endpoint),
      before_state: event.before_state == null ? null : JSON.stringify(event.before_state),
      after_state: event.after_state == null ? null : JSON.stringify(event.after_state),
      outcome: event.outcome || "ERROR",
      http_status: nullable(event.http_status),
      source: event.source || "api",
      duration_ms: nullable(event.duration_ms)
    }
  );
}

function safeMongoDocument(event) {
  const document = { ...event };
  delete document.error;
  delete document.at;
  if (typeof document.timestamp === "string") document.timestamp = new Date(document.timestamp);
  if (!(document.timestamp instanceof Date) || Number.isNaN(document.timestamp.valueOf())) {
    throw Object.assign(new Error("invalid timestamp"), { code: "INVALID_TIMESTAMP" });
  }
  return document;
}

async function writeMongo(event) {
  const collection = getDb().collection("col_logs");
  const document = safeMongoDocument(event);
  const existing = await collection.findOne({ _id: document._id }, {
    projection: { request_id: 1, operation: 1, collection: 1, outcome: 1, document_id: 1 }
  });
  if (existing) {
    const sameEvent = existing.request_id === document.request_id &&
      existing.operation === document.operation && existing.collection === document.collection &&
      existing.outcome === document.outcome && existing.document_id === document.document_id;
    if (!sameEvent) throw Object.assign(new Error("event id collision"), { code: "EVENT_ID_CONFLICT" });
    return;
  }
  await collection.insertOne(document);
}

async function main() {
  let pgReady = false;
  let mongoReady = false;
  try { await sequelize.authenticate(); pgReady = true; } catch { /* keep SQL fallback pending */ }
  try { await connectMongo(); mongoReady = true; } catch { /* keep Mongo fallback pending */ }

  try {
    const report = await replayFallbacks({
      directory,
      sqlFile,
      mongoFile,
      writeSql: async (event) => {
        if (!pgReady) throw Object.assign(new Error("PostgreSQL unavailable"), { code: "POSTGRES_UNAVAILABLE" });
        await writeSql(event);
      },
      writeMongo: async (event) => {
        if (!mongoReady) throw Object.assign(new Error("MongoDB unavailable"), { code: "MONGO_UNAVAILABLE" });
        await writeMongo(event);
      }
    });
    console.log(JSON.stringify({ status: report.errors.length ? "partial" : "complete", postgres_available: pgReady, mongodb_available: mongoReady, ...report }, null, 2));
    if (report.errors.length) process.exitCode = 1;
  } finally {
    await Promise.allSettled([sequelize.close(), closeMongo()]);
  }
}

main().catch((error) => {
  console.error("No se pudo iniciar el reprocesamiento:", error.code || "REPLAY_START_FAILED");
  process.exitCode = 1;
});
