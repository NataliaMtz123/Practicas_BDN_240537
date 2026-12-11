"use strict";

const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const assert = require("node:assert/strict");
const { appendDurable, replayFallbacks, stableEventId } = require("../api/src/audit/fallback");

const suite = "Reprocesamiento durable de auditor?a";

async function fixture() {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "u3-audit-replay-"));
  return {
    directory,
    sqlFile: path.join(directory, "audit-sql-fallback.jsonl"),
    mongoFile: path.join(directory, "audit-mongo-fallback.jsonl")
  };
}

async function removeFixture(value) {
  await fs.rm(value.directory, { recursive: true, force: true });
}

const tests = {
  "appendDurable sincroniza los registros JSONL completos y concurrentes": async () => {
    const f = await fixture();
    try {
      await Promise.all(Array.from({ length: 12 }, (_, i) =>
        appendDurable(f.directory, f.sqlFile, { event_id: `event-${i}`, safe: true })
      ));
      const lines = (await fs.readFile(f.sqlFile, "utf8")).trim().split("\n");
      assert.equal(lines.length, 12);
      assert.equal(new Set(lines.map((line) => JSON.parse(line).event_id)).size, 12);
      await assert.rejects(fs.stat(path.join(f.directory, ".audit-fallback.lock")), { code: "ENOENT" });
    } finally { await removeFixture(f); }
  },
  "SQL y Mongo rotan, reproducen y archivan ambos JSONL sin imprimir sus datos": async () => {
    const f = await fixture();
    const sqlId = "ae6da7f8-a4af-4f25-8dd9-31c8ef4e9db1";
    const mongoId = "e80d9df5-ef39-47d6-a00b-c047c7ed1bb7";
    const sqlSeen = new Set();
    const mongoSeen = new Set();
    try {
      await fs.writeFile(f.sqlFile, `${JSON.stringify({ event_id: sqlId, outcome: "PENDING", request_id: "req-safe" })}\n`);
      await fs.writeFile(f.mongoFile, `${JSON.stringify({ _id: mongoId, request_id: "req-safe", collection: "col_logs", operation: "Create" })}\n`);
      const report = await replayFallbacks({
        ...f,
        writeSql: async (event) => sqlSeen.add(event.event_id),
        writeMongo: async (event) => mongoSeen.add(event._id),
        now: new Date("2026-12-08T12:00:00.000Z")
      });
      assert.deepEqual(report.errors, []);
      assert.deepEqual(report.sql, { files: 1, events: 1 });
      assert.deepEqual(report.mongo, { files: 1, events: 1 });
      assert.ok(sqlSeen.has(sqlId));
      assert.ok(mongoSeen.has(mongoId));
      const second = await replayFallbacks({ ...f, writeSql: async () => assert.fail(), writeMongo: async () => assert.fail() });
      assert.deepEqual(second.sql, { files: 0, events: 0 });
      assert.deepEqual(second.mongo, { files: 0, events: 0 });
    } finally { await removeFixture(f); }
  },
  "replay normaliza la operacion legacy del simulador sin cambiar ids de correlacion": async () => {
    const f = await fixture();
    const eventId = "12f4c6a8-1e32-4b11-9d81-134eaa2f4d61";
    const requestId = "req-simulation-audit";
    const jobId = "2a8cd62d-c042-4352-b569-06a89346d489";
    const received = [];
    try {
      await fs.writeFile(f.mongoFile, `${JSON.stringify({
        _id: eventId, request_id: requestId, job_id: jobId,
        collection: "col_products_reviews", operation: "SIMULATION", source: "api"
      })}\n`);
      const report = await replayFallbacks({
        ...f,
        writeSql: async () => {},
        writeMongo: async (event) => received.push(event)
      });
      assert.deepEqual(report.errors, []);
      assert.equal(report.mongo.events, 1);
      assert.deepEqual(received[0], {
        _id: eventId, request_id: requestId, job_id: jobId,
        collection: "col_products_reviews", operation: "Create", source: "api"
      });
    } finally { await removeFixture(f); }
  },
  "un fallo parcial conserva el lote y reintenta con el mismo identificador SQL": async () => {
    const f = await fixture();
    const line = JSON.stringify({ request_id: "req-idempotent", outcome: "ERROR" });
    const stored = new Set();
    const attempted = [];
    try {
      await fs.writeFile(f.sqlFile, `${line}\n`);
      const first = await replayFallbacks({
        ...f,
        writeSql: async () => { throw Object.assign(new Error("db unavailable"), { code: "DB_DOWN" }); },
        writeMongo: async () => {}
      });
      assert.equal(first.errors.length, 1);
      const retry = await replayFallbacks({
        ...f,
        writeSql: async (event) => { attempted.push(event.event_id); stored.add(event.event_id); },
        writeMongo: async () => {}
      });
      assert.deepEqual(retry.errors, []);
      assert.equal(retry.sql.events, 1);
      assert.equal(attempted[0], stableEventId(line));
      assert.equal(stored.size, 1);
    } finally { await removeFixture(f); }
  },
  "reintento tras un commit parcial no duplica eventos ya almacenados": async () => {
    const f = await fixture();
    const stored = new Set();
    let failOnce = true;
    let attempts = 0;
    try {
      await fs.writeFile(f.sqlFile, `${JSON.stringify({ request_id: "req-a" })}\n${JSON.stringify({ request_id: "req-b" })}\n`);
      const first = await replayFallbacks({
        ...f,
        writeSql: async (event) => {
          attempts += 1;
          const inserted = !stored.has(event.event_id);
          stored.add(event.event_id);
          if (failOnce && attempts === 2) {
            failOnce = false;
            throw Object.assign(new Error("ack lost"), { code: "ACK_LOST" });
          }
          return { inserted };
        },
        writeMongo: async () => {}
      });
      assert.equal(first.errors.length, 1);
      const second = await replayFallbacks({
        ...f,
        writeSql: async (event) => { attempts += 1; stored.add(event.event_id); },
        writeMongo: async () => {}
      });
      assert.deepEqual(second.errors, []);
      assert.equal(second.sql.events, 2);
      assert.equal(stored.size, 2);
      assert.equal(attempts, 4);
    } finally { await removeFixture(f); }
  },
  "l?nea incompleta se conserva para revisi?n y no se reporta como reprocesada": async () => {
    const f = await fixture();
    try {
      await fs.writeFile(f.sqlFile, '{"request_id":"req-partial"');
      const report = await replayFallbacks({ ...f, writeSql: async () => {}, writeMongo: async () => {} });
      assert.equal(report.sql.events, 0);
      assert.equal(report.errors[0].code, "REPLAY_FAILED");
      const pending = (await fs.readdir(f.directory)).filter((name) => name.includes("audit-sql-fallback.jsonl.pending."));
      assert.equal(pending.length, 1);
      assert.ok((await fs.readFile(path.join(f.directory, pending[0]), "utf8")).startsWith('{"request_id"'));
    } finally { await removeFixture(f); }
  }
};

module.exports = { suite, tests };
