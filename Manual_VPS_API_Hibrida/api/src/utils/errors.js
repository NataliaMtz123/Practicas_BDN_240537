"use strict";

class ApiError extends Error {
  constructor(status, code, message, details = undefined) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
    this.expose = status < 500;
  }
}

const errors = {
  badRequest: (message = "Solicitud inválida", details) => new ApiError(400, "BAD_REQUEST", message, details),
  unauthorized: (message = "Autenticación requerida") => new ApiError(401, "UNAUTHORIZED", message),
  forbidden: (message = "No tiene permisos para esta operación") => new ApiError(403, "FORBIDDEN", message),
  notFound: (message = "Recurso no encontrado") => new ApiError(404, "NOT_FOUND", message),
  conflict: (message = "Conflicto con el estado actual", details) => new ApiError(409, "CONFLICT", message, details),
  unprocessable: (message = "Datos inválidos", details) => new ApiError(422, "VALIDATION_ERROR", message, details),
  tooMany: (message = "Demasiadas solicitudes") => new ApiError(429, "RATE_LIMITED", message),
  internal: (message = "Error interno") => new ApiError(500, "INTERNAL_ERROR", message),
  unavailable: (message = "Dependencia no disponible") => new ApiError(503, "DEPENDENCY_UNAVAILABLE", message)
};

function asyncHandler(fn) {
  return function wrapped(req, res, next) {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

module.exports = { ApiError, errors, asyncHandler };
