"use strict";

const { query, withContext } = require("../db/postgres");
const { errors } = require("../utils/errors");
const { resources, stripHidden } = require("../config/resources");
const repository = require("../repositories/base.repository");
const { isElevated, assertAuthenticated } = require("./access");

const productConfig = resources.products;

async function categoriesOf(productId) {
  return query(
    `SELECT c.id, c.name, c.description, pc.status
       FROM tbd_products_categories pc
       JOIN tbc_categories c ON c.id = pc.category_id
      WHERE pc.product_id = :productId
      ORDER BY c.name`,
    { productId }
  );
}

async function providersOf(productId) {
  return query(
    `SELECT pup.user_id, u.nickname, u.email, pup.type_ownership, pup.status, pup.avalaible_date
       FROM tbd_products_users_providers pup
       JOIN tb_users u ON u.id = pup.user_id
      WHERE pup.product_id = :productId
      ORDER BY pup.type_ownership NULLS LAST, pup.user_id`,
    { productId }
  );
}

async function isProviderOf(productId, userId) {
  const rows = await query(
    `SELECT 1
       FROM tbd_products_users_providers
      WHERE product_id = :productId AND user_id = :userId AND status = true`,
    { productId, userId }
  );
  return rows.length > 0;
}

async function assertCanManage(actor, productId, { write = true } = {}) {
  assertAuthenticated(actor);
  if (isElevated(actor)) return;
  if (actor.role !== "seller") throw errors.forbidden("Solo el vendedor propietario o un administrador");
  const owns = await isProviderOf(productId, actor.id);
  if (!owns) {
    // No se revela si el producto existe cuando no es propio.
    throw errors.notFound("Producto no encontrado");
  }
  if (write) return;
}

async function list(queryParams = {}) {
  const result = await repository.list(productConfig, queryParams);
  result.data = result.data.map(stripHidden);
  return result;
}

async function getById(id, { includeInactive = false } = {}) {
  const product = await repository.findById(productConfig, id, { includeInactive });
  if (!product) throw errors.notFound("Producto no encontrado");
  const [categories, providers] = await Promise.all([categoriesOf(id), providersOf(id)]);
  return { ...stripHidden(product), categories, providers };
}

async function create(data, actor, context) {
  assertAuthenticated(actor);
  if (!["seller", "admin", "superadmin"].includes(actor.role)) {
    throw errors.forbidden("Solo vendedores o administradores pueden crear productos");
  }
  const sellerId = actor.role === "seller" ? actor.id : (data.seller_id || actor.id);
  const categoryIds = [...new Set(data.category_ids || [])];

  const id = await withContext(
    { actorId: actor.id, actorRole: actor.role, requestId: context.requestId, clientIp: context.ip },
    async (transaction) => {
      if (categoryIds.length) {
        const found = await query(
          "SELECT id FROM tbc_categories WHERE id = ANY(:ids::int[]) AND status = true",
          { ids: categoryIds },
          transaction
        );
        if (found.length !== categoryIds.length) {
          throw errors.unprocessable("Una o más categorías no existen o están inactivas");
        }
      }
      const rows = await query(
        `INSERT INTO tb_products (sku, name, description, current_price, current_stock, status)
         VALUES (:sku, :name, :description, :price, :stock, COALESCE(:status, true))
         RETURNING id`,
        {
          sku: data.sku,
          name: data.name,
          description: data.description ?? null,
          price: data.current_price,
          stock: data.current_stock,
          status: data.status
        },
        transaction
      );
      const productId = rows[0].id;
      await query(
        `INSERT INTO tbd_products_users_providers (user_id, product_id, type_ownership, status)
         VALUES (:sellerId, :productId, 'Owner', true)
         ON CONFLICT (user_id, product_id) DO UPDATE SET status = true`,
        { sellerId, productId },
        transaction
      );
      for (const categoryId of categoryIds) {
        await query(
          `INSERT INTO tbd_products_categories (category_id, product_id)
           VALUES (:categoryId, :productId)
           ON CONFLICT (category_id, product_id) DO UPDATE SET status = true`,
          { categoryId, productId },
          transaction
        );
      }
      return productId;
    }
  );

  await context.audit?.({
    operation: "CREATE",
    resource: "products",
    recordId: id,
    description: `Producto creado: ${data.sku}`,
    after: { sku: data.sku, name: data.name, price: data.current_price }
  });
  return getById(id);
}

async function update(id, data, actor, context) {
  await assertCanManage(actor, id);
  const before = await repository.findById(productConfig, id, { includeInactive: true });
  if (!before) throw errors.notFound("Producto no encontrado");

  const allowed = ["sku", "name", "description", "current_price", "current_stock", "status"];
  const sets = [];
  const replacements = { id };
  let n = 0;
  for (const column of allowed) {
    if (data[column] !== undefined) {
      replacements[`v${n}`] = data[column];
      sets.push(`${column} = :v${n}`);
      n += 1;
    }
  }

  await withContext(
    { actorId: actor.id, actorRole: actor.role, requestId: context.requestId, clientIp: context.ip },
    async (transaction) => {
      if (sets.length) {
        await query(`UPDATE tb_products SET ${sets.join(", ")} WHERE id = :id`, replacements, transaction);
      }
      if (data.category_ids !== undefined) {
        const categoryIds = [...new Set(data.category_ids)];
        if (categoryIds.length) {
          const found = await query(
            "SELECT id FROM tbc_categories WHERE id = ANY(:ids::int[]) AND status = true",
            { ids: categoryIds },
            transaction
          );
          if (found.length !== categoryIds.length) {
            throw errors.unprocessable("Una o más categorías no existen o están inactivas");
          }
        }
        await query("DELETE FROM tbd_products_categories WHERE product_id = :id", { id }, transaction);
        for (const categoryId of categoryIds) {
          await query(
            "INSERT INTO tbd_products_categories (category_id, product_id) VALUES (:categoryId, :id)",
            { categoryId, id },
            transaction
          );
        }
      }
    }
  );

  await context.audit?.({
    operation: "UPDATE",
    resource: "products",
    recordId: id,
    description: `Producto actualizado: ${before.sku}`,
    before,
    after: data
  });
  return getById(id);
}

async function remove(id, actor, context) {
  await assertCanManage(actor, id);
  const before = await repository.findById(productConfig, id, { includeInactive: true });
  if (!before) throw errors.notFound("Producto no encontrado");

  await withContext(
    { actorId: actor.id, actorRole: actor.role, requestId: context.requestId, clientIp: context.ip },
    async (transaction) => {
      await query("UPDATE tb_products SET status = false WHERE id = :id", { id }, transaction);
      await query(
        "UPDATE tbd_products_users_providers SET status = false WHERE product_id = :id",
        { id },
        transaction
      );
    }
  );
  await context.audit?.({
    operation: "DELETE",
    resource: "products",
    recordId: id,
    description: `Baja lógica de producto: ${before.sku}`,
    before
  });
  return { id, deleted: true, mode: "soft_delete" };
}

module.exports = {
  list,
  getById,
  create,
  update,
  remove,
  categoriesOf,
  providersOf,
  isProviderOf,
  assertCanManage
};
