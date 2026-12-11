"use strict";

const { query, withContext } = require("../db/postgres");
const { errors } = require("../utils/errors");
const { resources } = require("../config/resources");
const repository = require("../repositories/base.repository");
const { assertElevated } = require("./access");

const CATALOGS = Object.freeze({
  paymentMethodTypes: {
    config: resources.paymentMethodTypes,
    columns: ["code", "description", "status"],
    auditResource: "payment_method_types"
  },
  paymentMethods: {
    config: resources.paymentMethods,
    columns: ["name", "description", "status"],
    auditResource: "payment_methods"
  }
});

function catalogFor(key) {
  const catalog = CATALOGS[key];
  if (!catalog) throw errors.notFound("Catálogo no encontrado");
  return catalog;
}

function mapDatabaseConflict(error, key) {
  const code = error.parent?.code || error.original?.code || error.code;
  if (code === "23505") {
    throw errors.conflict(key === "paymentMethodTypes"
      ? "El código de tipo de pago ya existe"
      : "El método de pago ya existe");
  }
  throw error;
}

async function list(key, queryParams = {}) {
  const { config } = catalogFor(key);
  return repository.list(config, queryParams);
}

async function getById(key, id, { includeInactive = false } = {}) {
  const { config } = catalogFor(key);
  const row = await repository.findById(config, id, { includeInactive });
  if (!row) throw errors.notFound("Elemento de catálogo no encontrado");
  return row;
}

async function create(key, data, actor, context) {
  assertElevated(actor);
  const catalog = catalogFor(key);
  try {
    const rows = await withContext(
      { actorId: actor.id, actorRole: actor.role, requestId: context.requestId, clientIp: context.ip },
      async (transaction) => {
        const keys = catalog.columns.filter((column) => data[column] !== undefined);
        const replacements = {};
        const columns = keys.map((column, index) => {
          replacements[`v${index}`] = data[column];
          return `"${column}"`;
        });
        const values = keys.map((_, index) => `:v${index}`);
        const inserted = await query(
          `INSERT INTO "${catalog.config.table}" (${columns.join(", ")})
           VALUES (${values.join(", ")}) RETURNING *`,
          replacements,
          transaction
        );
        return inserted[0];
      }
    );
    await context.audit?.({
      operation: "CREATE", resource: catalog.auditResource, recordId: rows.id,
      description: `Elemento creado en ${catalog.auditResource}`,
      after: rows
    });
    return rows;
  } catch (error) {
    mapDatabaseConflict(error, key);
  }
}

async function update(key, id, data, actor, context) {
  assertElevated(actor);
  const catalog = catalogFor(key);
  const before = await getById(key, id, { includeInactive: true });
  const keys = catalog.columns.filter((column) => data[column] !== undefined);
  if (!keys.length) throw errors.badRequest("No hay campos permitidos para actualizar");
  try {
    const replacements = { id };
    const sets = keys.map((column, index) => {
      replacements[`v${index}`] = data[column];
      return `"${column}" = :v${index}`;
    });
    const rows = await withContext(
      { actorId: actor.id, actorRole: actor.role, requestId: context.requestId, clientIp: context.ip },
      (transaction) => query(
        `UPDATE "${catalog.config.table}" SET ${sets.join(", ")}, last_update = now()
          WHERE id = :id RETURNING *`,
        replacements,
        transaction
      )
    );
    await context.audit?.({
      operation: "UPDATE", resource: catalog.auditResource, recordId: id,
      description: `Elemento actualizado en ${catalog.auditResource}`, before, after: rows[0]
    });
    return rows[0];
  } catch (error) {
    mapDatabaseConflict(error, key);
  }
}

async function remove(key, id, actor, context) {
  assertElevated(actor);
  const catalog = catalogFor(key);
  const before = await getById(key, id, { includeInactive: true });
  const rows = await withContext(
    { actorId: actor.id, actorRole: actor.role, requestId: context.requestId, clientIp: context.ip },
    (transaction) => query(
      `UPDATE "${catalog.config.table}"
          SET status = false, last_update = now()
        WHERE id = :id AND status = true RETURNING *`,
      { id },
      transaction
    )
  );
  if (!rows.length) throw errors.conflict("El elemento ya está inactivo");
  await context.audit?.({
    operation: "UPDATE", resource: catalog.auditResource, recordId: id,
    description: `Elemento desactivado en ${catalog.auditResource}`, before, after: rows[0]
  });
  return { id, deleted: true, mode: "soft_delete" };
}

module.exports = { list, getById, create, update, remove, CATALOGS };
