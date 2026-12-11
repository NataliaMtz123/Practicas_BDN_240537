"use strict";

const { query } = require("../db/postgres");
const { ident, pageParams, paged, sortParams, dateRange, boolValue } = require("../utils/http");
const { errors } = require("../utils/errors");

function buildConditions(config, queryParams, replacements) {
  const clauses = [];
  let n = 0;
  const add = (sql, value) => {
    const key = `p${n++}`;
    replacements[key] = value;
    clauses.push(sql.replace("?", `:${key}`));
  };

  for (const [queryName, dbColumn] of Object.entries(config.filters || {})) {
    if (queryParams[queryName] !== undefined && queryParams[queryName] !== "") {
      const column = typeof dbColumn === "string" ? dbColumn : dbColumn.column;
      const type = typeof dbColumn === "string" ? "text" : dbColumn.type;
      let value = queryParams[queryName];
      if (type === "boolean") value = boolValue(value);
      if (type === "number") {
        value = Number(value);
        if (!Number.isFinite(value)) throw errors.badRequest(`${queryName} debe ser numérico`);
      }
      if (type === "boolean" || type === "number") add(`${ident(column)} = ?`, value);
      else add(`${ident(column)}::text ILIKE ?`, `%${String(value)}%`);
    }
  }

  if (config.searchColumns?.length && queryParams.q) {
    const parts = config.searchColumns.map((column) => `${ident(column)}::text ILIKE :qSearch`);
    replacements.qSearch = `%${String(queryParams.q).slice(0, 100)}%`;
    clauses.push(`(${parts.join(" OR ")})`);
  }

  if (config.dateColumn) {
    const { from, to } = dateRange(queryParams);
    if (from) add(`${ident(config.dateColumn)} >= ?`, from);
    if (to) add(`${ident(config.dateColumn)} <= ?`, to);
  }

  if (config.scope) {
    const scope = config.scope(queryParams, replacements);
    if (scope?.sql) clauses.push(scope.sql);
  }

  return clauses.length ? `WHERE ${clauses.join(" AND ")}` : "";
}

function selectList(config) {
  if (config.selectColumns?.length) {
    return config.selectColumns.map((c) => `${ident(c)} AS ${ident(c)}`).join(", ");
  }
  return "*";
}

async function list(config, queryParams = {}, extra = {}) {
  const { page, limit, offset } = pageParams(queryParams, config.maxPageSize || 100);
  const replacements = {};
  const where = buildConditions(config, queryParams, replacements);
  const sort = sortParams(
    queryParams,
    config.sortable || [config.idColumn],
    { column: config.defaultSort || config.idColumn, order: config.defaultOrder || "desc" }
  );
  const table = ident(config.table);
  const idCol = ident(config.idColumn);

  const countRows = await query(`SELECT count(*)::int AS total FROM ${table} ${where}`, replacements);
  const total = countRows[0]?.total || 0;

  replacements.limitValue = limit;
  replacements.offsetValue = offset;
  const rows = await query(
    `SELECT ${selectList(config)}
       FROM ${table}
       ${where}
      ORDER BY ${ident(sort.column)} ${sort.order.toUpperCase()}, ${idCol} DESC
      LIMIT :limitValue OFFSET :offsetValue`,
    replacements
  );

  const mapped = extra.map ? rows.map(extra.map) : rows;
  return paged(mapped, total, { page, limit });
}

async function findById(config, id, { includeInactive = false } = {}) {
  const replacements = { idValue: id };
  let where = `WHERE ${ident(config.idColumn)} = :idValue`;
  if (config.softDelete && !includeInactive) where += ` AND ${ident(config.softDelete)} = true`;
  const rows = await query(
    `SELECT ${selectList(config)} FROM ${ident(config.table)} ${where} LIMIT 1`,
    replacements
  );
  return rows[0] || null;
}

async function findOneBy(config, column, value) {
  if (!config.filterableColumns?.includes(column) && column !== config.idColumn) {
    throw new Error(`Columna no permitida: ${column}`);
  }
  const rows = await query(
    `SELECT * FROM ${ident(config.table)} WHERE ${ident(column)} = :value LIMIT 1`,
    { value }
  );
  return rows[0] || null;
}

async function create(config, data) {
  const entries = Object.entries(data).filter(([key, value]) => (
    config.createColumns.includes(key) && value !== undefined
  ));
  if (!entries.length) throw errors.badRequest("No hay campos para insertar");
  const columns = entries.map(([key]) => ident(key)).join(", ");
  const placeholders = entries.map((_, i) => `:v${i}`).join(", ");
  const replacements = {};
  entries.forEach(([, value], i) => { replacements[`v${i}`] = value; });
  const returning = config.returning || "*";
  const rows = await query(
    `INSERT INTO ${ident(config.table)} (${columns})
     VALUES (${placeholders})
     RETURNING ${returning}`,
    replacements
  );
  return rows[0] || null;
}

async function update(config, id, data) {
  const entries = Object.entries(data).filter(([key, value]) => (
    config.updateColumns.includes(key) && value !== undefined
  ));
  if (!entries.length) throw errors.badRequest("No hay campos para actualizar");
  const replacements = { idValue: id };
  const sets = entries.map(([key, value], i) => {
    replacements[`v${i}`] = value;
    return `${ident(key)} = :v${i}`;
  });
  const rows = await query(
    `UPDATE ${ident(config.table)}
        SET ${sets.join(", ")}
      WHERE ${ident(config.idColumn)} = :idValue
      RETURNING ${config.returning || "*"}`,
    replacements
  );
  return rows[0] || null;
}

async function remove(config, id) {
  if (config.softDelete) {
    const rows = await query(
      `UPDATE ${ident(config.table)}
          SET ${ident(config.softDelete)} = false
        WHERE ${ident(config.idColumn)} = :idValue
        RETURNING ${config.returning || "*"}`,
      { idValue: id }
    );
    return rows[0] || null;
  }
  const rows = await query(
    `DELETE FROM ${ident(config.table)}
      WHERE ${ident(config.idColumn)} = :idValue
      RETURNING ${config.returning || "*"}`,
    { idValue: id }
  );
  return rows[0] || null;
}

module.exports = { list, findById, findOneBy, create, update, remove, buildConditions };
