"use strict";

const audit = require("./service");

/**
 * Construye el contexto de auditoría que consumen los servicios.
 * El actor proviene del JWT (req.actor) y nunca del cuerpo de la petición.
 */
function auditContext(req, overrides = {}) {
  return {
    requestId: req.requestId,
    ip: req.clientIp,
    async audit(event = {}) {
      const actor = req.actor;
      await audit.recordSqlEvent({
        requestId: req.requestId,
        actorId: event.actorId ?? actor?.id ?? null,
        actorRole: event.actorRole || actor?.role || "not_registered",
        actorEmail: event.actorEmail || actor?.email,
        ip: req.clientIp,
        engine: event.engine || "api",
        resource: event.resource || audit.resourceFromPath(req),
        recordId: event.recordId ?? req.params?.id ?? null,
        method: req.method,
        endpoint: req.originalUrl?.split("?")[0],
        operation: event.operation || "READ",
        outcome: event.outcome || "SUCCESS",
        httpStatus: event.httpStatus ?? req.res?.statusCode ?? null,
        description: event.description,
        durationMs: event.durationMs,
        before: event.before,
        after: event.after,
        source: event.source || "api",
        jobId: event.jobId,
        ...overrides
      });
    }
  };
}

module.exports = { auditContext };
