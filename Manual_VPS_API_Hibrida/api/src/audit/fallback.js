"use strict";

const fs = require("node:fs/promises");
const path = require("node:path");
const { randomUUID, createHash } = require("node:crypto");

const LOCK_NAME = ".audit-fallback.lock";
const LOCK_TIMEOUT_MS = 30_000;
const STALE_LOCK_MS = 15 * 60_000;

function stableEventId(line) {
  const hex = createHash("sha256").update(line, "utf8").digest("hex").slice(0, 32).split("");
  hex[12] = "5";
  hex[16] = ((parseInt(hex[16], 16) & 0x3) | 0x8).toString(16);
  const value = hex.join("");
  return `${value.slice(0, 8)}-${value.slice(8, 12)}-${value.slice(12, 16)}-${value.slice(16, 20)}-${value.slice(20)}`;
}

function validUuid(value) {
  return typeof value === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function acquireLock(directory, timeoutMs = LOCK_TIMEOUT_MS) {
  const lockPath = path.join(directory, LOCK_NAME);
  const startedAt = Date.now();
  await fs.mkdir(directory, { recursive: true, mode: 0o700 });

  while (Date.now() - startedAt < timeoutMs) {
    try {
      const handle = await fs.open(lockPath, "wx", 0o600);
      await handle.writeFile(`${JSON.stringify({ pid: process.pid, created_at: new Date().toISOString() })}\n`, "utf8");
      await handle.sync();
      return async () => {
        await handle.close();
        await fs.unlink(lockPath).catch(() => {});
      };
    } catch (error) {
      if (error.code !== "EEXIST") throw error;
      try {
        const [raw, stat] = await Promise.all([fs.readFile(lockPath, "utf8"), fs.stat(lockPath)]);
        const lock = JSON.parse(raw);
        let alive = true;
        try { process.kill(Number(lock.pid), 0); } catch (probe) { alive = probe.code !== "ESRCH"; }
        if (!alive && Date.now() - stat.mtimeMs > STALE_LOCK_MS) {
          await fs.unlink(lockPath);
          continue;
        }
      } catch (readError) {
        if (readError.code === "ENOENT") continue;
      }
      await wait(50);
    }
  }

  const error = new Error("Auditoría temporal ocupada; reintente más tarde");
  error.code = "AUDIT_FALLBACK_LOCK_TIMEOUT";
  throw error;
}

async function withAuditFallbackLock(directory, action, timeoutMs) {
  const release = await acquireLock(directory, timeoutMs);
  try {
    return await action();
  } finally {
    await release();
  }
}

async function appendDurable(directory, filename, payload) {
  return withAuditFallbackLock(directory, async () => {
    const handle = await fs.open(filename, "a", 0o600);
    try {
      await handle.writeFile(`${JSON.stringify(payload)}\n`, "utf8");
      await handle.sync();
    } finally {
      await handle.close();
    }
  });
}

function cleanLine(line, kind) {
  const payload = JSON.parse(line);
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new Error("El registro de contingencia no es un objeto JSON");
  }
  if (kind === "sql") {
    const eventId = validUuid(payload.event_id) ? payload.event_id : stableEventId(line);
    return { ...payload, event_id: eventId };
  }
  if (!validUuid(payload._id)) throw new Error("El evento NoSQL no tiene un _id UUID válido");
  // Version anterior del simulador escribía "SIMULATION", valor no admitido
  // por el validador de col_logs. Es una inserción de registros sintéticos;
  // normalizar a Create conserva event_id, request_id y job_id.
  if (payload.operation === "SIMULATION"
    && ["col_users_adress", "col_products_reviews", "col_shipment_tracking"].includes(payload.collection)) {
    return { ...payload, operation: "Create" };
  }
  return payload;
}

async function rotateActiveFile(activeFile) {
  const rotated = `${activeFile}.pending.${Date.now()}.${randomUUID()}`;
  try {
    await fs.rename(activeFile, rotated);
    return rotated;
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
}

async function pendingFiles(directory, activeFile) {
  const prefix = `${path.basename(activeFile)}.pending.`;
  const names = (await fs.readdir(directory)).filter((name) => name.startsWith(prefix)).sort();
  return names.map((name) => path.join(directory, name));
}

async function replayOne(file, kind, writeEvent) {
  const source = await fs.readFile(file, "utf8");
  if (source && !source.endsWith("\n")) {
    throw new Error("El archivo termina en una línea incompleta; se conserva para revisión");
  }
  const lines = source.split("\n").filter(Boolean);
  let replayed = 0;
  for (const line of lines) {
    const payload = cleanLine(line, kind);
    await writeEvent(payload);
    replayed += 1;
  }
  return replayed;
}

async function replayFallbacks({ directory, sqlFile, mongoFile, writeSql, writeMongo, now = new Date() }) {
  return withAuditFallbackLock(directory, async () => {
    await rotateActiveFile(sqlFile);
    await rotateActiveFile(mongoFile);
    const report = { sql: { files: 0, events: 0 }, mongo: { files: 0, events: 0 }, errors: [] };

    for (const [kind, activeFile, writer] of [["sql", sqlFile, writeSql], ["mongo", mongoFile, writeMongo]]) {
      const files = await pendingFiles(directory, activeFile);
      for (const file of files) {
        try {
          const events = await replayOne(file, kind, writer);
          const archive = path.join(directory, "replayed");
          await fs.mkdir(archive, { recursive: true, mode: 0o700 });
          const archived = path.join(archive, `${path.basename(file)}.${now.toISOString().replace(/[:.]/g, "-")}.done`);
          await fs.rename(file, archived);
          report[kind].files += 1;
          report[kind].events += events;
        } catch (error) {
          report.errors.push({ kind, file: path.basename(file), code: error.code || "REPLAY_FAILED" });
        }
      }
    }
    return report;
  });
}

module.exports = {
  LOCK_NAME,
  appendDurable,
  replayFallbacks,
  stableEventId,
  validUuid
};
