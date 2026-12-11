"use strict";

const { ApiError } = require("../utils/errors");
const { elapsedMs } = require("./request-context");
const audit = require("../audit/service");

function mapDatabaseError(error) {
  if (error.name === "SequelizeUniqueConstraintError") {
    return new ApiError(409, "DUPLICATE", "El recurso ya existe", error.errors?.map((e) => ({
      field: e.path, message: e.message
    })));
  }
  if (error.name === "SequelizeForeignKeyConstraintError") {
    return new ApiError(409, "REFERENCE_CONFLICT", "La referencia no existe o está en uso");
  }
  if (error.name === "SequelizeCheckConstraintError") {
    return new ApiError(422, "CHECK_VIOLATION", "Una regla de negocio impidió la operación");
  }
  if (error.name === "SequelizeDatabaseError" && error.parent?.code === "23514") {
    return new ApiError(422, "CHECK_VIOLATION", error.parent.message);
  }
  if (error.name === "SequelizeDatabaseError" && error.parent?.code === "23503") {
    return new ApiError(409, "REFERENCE_CONFLICT", "La referencia no existe o está en uso");
  }
  if (error.name === "SequelizeDatabaseError" && error.parent?.code === "23505") {
    return new ApiError(409, "DUPLICATE", "El recurso ya existe");
  }
  if (error.name === "ValidationError" && error.errors) {
    return new ApiError(422, "VALIDATION_ERROR", "Datos inválidos", Object.keys(error.errors).map((field) => ({
      field, message: error.errors[field].message
    })));
  }
  return null;
}

/** Traduce los errores del analizador de cuerpo de Express. */
function mapParserError(error) {
  if (error?.type === "entity.parse.failed") {
    return new ApiError(400, "INVALID_JSON", "El cuerpo de la solicitud no es JSON válido");
  }
  if (error?.type === "entity.too.large") {
    return new ApiError(413, "PAYLOAD_TOO_LARGE", "El cuerpo de la solicitud supera el límite permitido");
  }
  if (error?.type === "encoding.unsupported") {
    return new ApiError(415, "UNSUPPORTED_ENCODING", "La codificación del cuerpo no está soportada");
  }
  return null;
}

function notFound(req, res, next) {
  next(new ApiError(404, "ROUTE_NOT_FOUND", `Ruta no encontrada: ${req.method} ${req.path}`));
}

async function errorHandler(error, req, res, next) { // eslint-disable-line no-unused-vars
  const mapped = error instanceof ApiError
    ? error
    : (mapDatabaseError(error) || mapParserError(error));
  const status = mapped?.status || (error.code === "MONGO_UNAVAILABLE" ? 503 : 500);
  const code = mapped?.code || (error.code === "MONGO_UNAVAILABLE" ? "MONGO_UNAVAILABLE" : "INTERNAL_ERROR");
  const message = mapped?.message || (status >= 500 ? "Error interno del servidor" : error.message);

  const body = {
    error: {
      code,
      message,
      request_id: req.requestId,
      ...(mapped?.details ? { details: mapped.details } : {})
    }
  };

  // Registra el código de error para que requestAuditMiddleware emita un único
  // evento final de solicitud sin duplicados ni pérdida de contexto.
  res.locals.auditErrorCode = code;
  res.locals.auditOperation = status === 401 || status === 403 ? "DENIED" : "ERROR";

  if (res.headersSent) return;
  res.status(status).json(body);
}

module.exports = { errorHandler, notFound, mapDatabaseError, mapParserError };
