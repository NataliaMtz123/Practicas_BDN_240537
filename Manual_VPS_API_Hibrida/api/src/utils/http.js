"use strict";

const { errors } = require("./errors");

const IDENTIFIER = /^[a-z_][a-z0-9_]*$/;

function ident(name) {
  if (!IDENTIFIER.test(name)) {
    throw new Error(`Identificador SQL no permitido: ${name}`);
  }
  return `"${name}"`;
}

function normalizeIp(ip) {
  if (!ip) return null;
  const clean = String(ip).replace(/^::ffff:/, "");
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(clean)) return clean;
  return null;
}

function pageParams(query, maxPageSize = 100) {
  const page = Number(query.page ?? 1);
  const limit = Number(query.limit ?? 20);
  if (!Number.isInteger(page) || page < 1) {
    throw errors.badRequest("page debe ser un entero mayor o igual a 1");
  }
  if (!Number.isInteger(limit) || limit < 1 || limit > maxPageSize) {
    throw errors.badRequest(`limit debe estar entre 1 y ${maxPageSize}`);
  }
  return { page, limit, offset: (page - 1) * limit };
}

function paged(items, total, { page, limit }) {
  return {
    data: items,
    pagination: {
      page,
      limit,
      total,
      pages: total === 0 ? 0 : Math.ceil(total / limit)
    }
  };
}

function sortParams(query, allowed, fallback) {
  const sort = String(query.sort || fallback.column);
  const order = String(query.order || fallback.order || "asc").toLowerCase();
  if (!allowed.includes(sort)) {
    throw errors.badRequest(`sort debe ser uno de: ${allowed.join(", ")}`);
  }
  if (!["asc", "desc"].includes(order)) {
    throw errors.badRequest("order debe ser asc o desc");
  }
  return { column: sort, order };
}

function dateRange(query) {
  const from = query.from ? new Date(query.from) : null;
  const to = query.to ? new Date(query.to) : null;
  if (from && Number.isNaN(from.getTime())) throw errors.badRequest("from no es una fecha válida");
  if (to && Number.isNaN(to.getTime())) throw errors.badRequest("to no es una fecha válida");
  if (from && to && from > to) throw errors.badRequest("from no puede ser posterior a to");
  return { from, to };
}

function boolValue(value) {
  if (value === undefined) return undefined;
  if (value === true || value === "true" || value === "1") return true;
  if (value === false || value === "false" || value === "0") return false;
  throw errors.badRequest("Se esperaba un valor booleano");
}

function pick(source, keys) {
  const out = {};
  for (const key of keys) {
    if (source[key] !== undefined) out[key] = source[key];
  }
  return out;
}

function assertAllowedFields(body, allowed, label = "cuerpo") {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw errors.unprocessable(`El ${label} debe ser un objeto JSON`);
  }
  const unknown = Object.keys(body).filter((key) => !allowed.includes(key));
  if (unknown.length) {
    throw errors.unprocessable(`Campos no permitidos: ${unknown.join(", ")}`);
  }
}

module.exports = {
  IDENTIFIER,
  ident,
  normalizeIp,
  pageParams,
  paged,
  sortParams,
  dateRange,
  boolValue,
  pick,
  assertAllowedFields
};
