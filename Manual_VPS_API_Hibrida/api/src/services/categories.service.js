"use strict";

const { query, withContext } = require("../db/postgres");
const { errors } = require("../utils/errors");
const { resources } = require("../config/resources");
const repository = require("../repositories/base.repository");
const { assertElevated } = require("./access");

const categoryConfig = resources.categories;

async function list(queryParams = {}) {
  const result = await repository.list(categoryConfig, queryParams);
  if (queryParams.flat === "true") {
    return result;
  }
  const byParent = new Map();
  for (const row of result.data) {
    const key = row.sup_id_category ?? null;
    if (!byParent.has(key)) byParent.set(key, []);
    byParent.get(key).push(row);
  }
  const build = (parentId) => (byParent.get(parentId) || []).map((row) => ({
    ...row,
    children: build(row.id)
  }));
  return { ...result, data: build(null), flat: result.data.length };
}

async function getById(id, { includeInactive = false } = {}) {
  const row = await repository.findById(categoryConfig, id, { includeInactive });
  if (!row) throw errors.notFound("Categoría no encontrada");
  const productCount = await query(
    "SELECT count(*)::int AS total FROM tbd_products_categories WHERE category_id = :id AND status = true",
    { id }
  );
  return { ...row, products: productCount[0].total };
}

async function create(data, actor, context) {
  assertElevated(actor);
  if (data.sup_id_category) await getById(data.sup_id_category);
  try {
    const row = await withContext(
      { actorId: actor.id, actorRole: actor.role, requestId: context.requestId, clientIp: context.ip },
      (transaction) => query(
        `INSERT INTO tbc_categories (name, description, sup_id_category, status)
         VALUES (:name, :description, :sup, COALESCE(:status, true))
         RETURNING *`,
        {
          name: data.name,
          description: data.description ?? null,
          sup: data.sup_id_category ?? null,
          status: data.status
        },
        transaction
      )
    );
    await context.audit?.({
      operation: "CREATE", resource: "categories", recordId: row[0].id,
      description: `Categoría creada: ${data.name}`, after: row[0]
    });
    return row[0];
  } catch (error) {
    if (error.parent?.code === "23505") throw errors.conflict("Ya existe una categoría con ese nombre");
    throw error;
  }
}

async function update(id, data, actor, context) {
  assertElevated(actor);
  const current = await getById(id, { includeInactive: true });
  if (data.sup_id_category === id) throw errors.badRequest("Una categoría no puede ser su propia superior");
  if (data.sup_id_category) await getById(data.sup_id_category);

  const row = await withContext(
    { actorId: actor.id, actorRole: actor.role, requestId: context.requestId, clientIp: context.ip },
    (transaction) => query(
      `UPDATE tbc_categories
          SET name = COALESCE(:name, name),
              description = COALESCE(:description, description),
              sup_id_category = COALESCE(:sup, sup_id_category),
              status = COALESCE(:status, status)
        WHERE id = :id
        RETURNING *`,
      {
        id,
        name: data.name ?? null,
        description: data.description ?? null,
        sup: data.sup_id_category ?? null,
        status: data.status ?? null
      },
      transaction
    )
  );
  await context.audit?.({
    operation: "UPDATE", resource: "categories", recordId: id,
    description: `Categoría actualizada: ${current.name}`, before: current, after: row[0]
  });
  return row[0];
}

async function remove(id, actor, context) {
  assertElevated(actor);
  const current = await getById(id, { includeInactive: true });
  const children = await query(
    "SELECT count(*)::int AS total FROM tbc_categories WHERE sup_id_category = :id AND status = true",
    { id }
  );
  if (children[0].total > 0) throw errors.conflict("La categoría tiene subcategorías activas");
  const row = await withContext(
    { actorId: actor.id, actorRole: actor.role, requestId: context.requestId, clientIp: context.ip },
    (transaction) => query(
      "UPDATE tbc_categories SET status = false WHERE id = :id RETURNING *",
      { id },
      transaction
    )
  );
  await context.audit?.({
    operation: "DELETE", resource: "categories", recordId: id,
    description: `Baja lógica de categoría: ${current.name}`, before: current
  });
  return { id, deleted: true, mode: "soft_delete", row: row[0] };
}

module.exports = { list, getById, create, update, remove };
