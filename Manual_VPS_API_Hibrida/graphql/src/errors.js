"use strict";

const { GraphQLError } = require("graphql");

function gqlError(message, code, details) {
  const extensions = { code };
  if (details !== undefined) extensions.details = details;
  return new GraphQLError(message, { extensions });
}

const fail = {
  badInput: (message, details) => gqlError(message, "BAD_USER_INPUT", details),
  unauthenticated: (message = "Se requiere un JWT válido") => gqlError(message, "UNAUTHENTICATED"),
  forbidden: (message = "El rol o la propiedad del recurso no autorizan esta operación") =>
    gqlError(message, "FORBIDDEN"),
  notFound: (message = "Recurso no encontrado") => gqlError(message, "NOT_FOUND"),
  conflict: (message) => gqlError(message, "CONFLICT"),
  unavailable: (message = "Fuente de datos no disponible") => gqlError(message, "DATA_SOURCE_UNAVAILABLE")
};

function normalizeMongoError(error, fallbackMessage = "No se pudo completar la operación") {
  if (error?.code === 121) return fail.badInput("El documento no cumple el JSON Schema de la colección");
  if (error?.code === 11000) return gqlError("El identificador ya existe", "CONFLICT");
  if (error?.name === "MongoServerSelectionError" || error?.name === "MongoNetworkError") {
    return fail.unavailable("MongoDB no está disponible");
  }
  return new GraphQLError(fallbackMessage, { extensions: { code: "INTERNAL_SERVER_ERROR" } });
}

module.exports = { gqlError, fail, normalizeMongoError };
