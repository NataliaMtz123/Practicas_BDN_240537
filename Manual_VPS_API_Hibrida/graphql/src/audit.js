"use strict";

const { randomUUID } = require("node:crypto");
const config = require("./config");

const SENSITIVE = new Set([
  "password", "password_hash", "legacy_password_md5", "token", "authorization",
  "secret", "card_number", "cvv", "street", "exterior_number", "interior_number",
  "recipient_phone", "phone", "email"
]);

function redact(value, depth = 0) {
  if (value == null || depth > 3) return value == null ? null : "[recortado]";
  if (Array.isArray(value)) return value.slice(0, 20).map((item) => redact(item, depth + 1));
  if (typeof value === "object") {
    const copy = {};
    for (const [key, item] of Object.entries(value)) {
      copy[key] = SENSITIVE.has(key) ? "[redactado]" : redact(item, depth + 1);
    }
    return copy;
  }
  if (typeof value === "string") return value.slice(0, 500);
  return value;
}

/**
 * Registra un evento GraphQL en col_logs. Una falla del log nunca debe tumbar
 * la operación de negocio, pero sí se informa por consola.
 */
function createAudit(db) {
  const collection = config.audit.enabled ? db.collection("col_logs") : null;

  async function record(context, event) {
    if (!collection) return;
    const actor = context.actor || {};
    const document = {
      _id: randomUUID(),
      timestamp: new Date(),
      source: "graphql",
      operation: event.operation,
      authenticated_user: String(actor.email || actor.subject || "anonymous"),
      role: actor.role || "not_registered",
      source_ip: context.sourceIp || null,
      collection: event.collection,
      document_id: event.documentId == null ? null : String(event.documentId),
      description: String(event.description || "Operación GraphQL").slice(0, 500),
      operation_status: event.status || "success",
      previous_data: event.before ? redact(event.before) : null,
      new_data: event.after ? redact(event.after) : null,
      request_id: context.requestId || null,
      actor_id: actor.id ?? null,
      actor_role: actor.role || "not_registered",
      engine: "graphql",
      resource: event.collection,
      record_id: event.documentId == null ? null : String(event.documentId),
      method: "POST",
      endpoint: "/graphql",
      outcome: event.status || "success"
    };
    try {
      await collection.insertOne(document);
    } catch (error) {
      console.error("[graphql] No se pudo escribir en col_logs:", error.message);
    }
  }

  async function read(context, collectionName, description, action, documentId = null) {
    try {
      const result = await action();
      await record(context, {
        operation: "Read",
        collection: collectionName,
        documentId,
        status: "success",
        description
      });
      return result;
    } catch (error) {
      await record(context, {
        operation: "Read",
        collection: collectionName,
        documentId,
        status: "error",
        description
      });
      throw error;
    }
  }

  async function write(context, event, action) {
    await record(context, { ...event, status: "pending", description: `${event.description} (inicio)` });
    try {
      const result = await action();
      await record(context, { ...event, status: "success", description: `${event.description} (éxito)` });
      return result;
    } catch (error) {
      const status = error?.extensions?.code === "FORBIDDEN" || error?.extensions?.code === "UNAUTHENTICATED"
        ? "denied"
        : "error";
      await record(context, {
        ...event,
        status,
        description: `${event.description} (${status}): ${error?.extensions?.code || "ERROR"}`
      });
      throw error;
    }
  }

  return { record, read, write };
}

module.exports = { createAudit, redact };
