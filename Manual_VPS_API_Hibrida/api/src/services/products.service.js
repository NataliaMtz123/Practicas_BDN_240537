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
    `SELECT pup.user_id, u.nickname, pup.type_ownership, pup.status, pup.avalaible_date
       FROM tbd_products_users_providers pup
       JOIN tb_users u ON u.id = pup.user_id
      WHERE pup.product_id = :productId AND pup.status = true AND u.status = true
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
          "SELECT id FROM tbc_categories WHERE id IN (:ids) AND status = true",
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
          status: data.status ?? null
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
            "SELECT id FROM tbc_categories WHERE id IN (:ids) AND status = true",
            { ids: categoryIds },
            transaction
          );
          if (found.length !== categoryIds.length) {
            throw errors.unprocessable("Una o más categorías no existen o están inactivas");
          }
        }
        // Keep the relation history and let the audit trigger observe removals.
        await query(
          "UPDATE tbd_products_categories SET status = false, last_update = now() WHERE product_id = :id",
          { id },
          transaction
        );
        for (const categoryId of categoryIds) {
          await query(
            `INSERT INTO tbd_products_categories (category_id, product_id, status)
             VALUES (:categoryId, :id, true)
             ON CONFLICT (category_id, product_id)
             DO UPDATE SET status = true, last_update = now()`,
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

async function assignCategory(productId, categoryId, actor, context) {
  await assertCanManage(actor, productId);
  const product = await repository.findById(productConfig, productId, { includeInactive: true });
  if (!product) throw errors.notFound("Producto no encontrado");
  if (!product.status) throw errors.conflict("No se pueden asignar categorías a un producto inactivo");
  const category = await query(
    "SELECT id FROM tbc_categories WHERE id = :id AND status = true",
    { id: categoryId }
  );
  if (!category.length) throw errors.unprocessable("La categoría no existe o está inactiva");

  const rows = await withContext(
    { actorId: actor.id, actorRole: actor.role, requestId: context.requestId, clientIp: context.ip },
    (transaction) => query(
      `INSERT INTO tbd_products_categories (category_id, product_id, status)
       VALUES (:categoryId, :productId, true)
       ON CONFLICT (category_id, product_id)
       DO UPDATE SET status = true, last_update = now()
       RETURNING *`,
      { categoryId, productId },
      transaction
    )
  );
  await context.audit?.({
    operation: "UPDATE", resource: "products_categories", recordId: `${categoryId}:${productId}`,
    description: `Categoría ${categoryId} asignada al producto ${productId}`, after: rows[0]
  });
  return { product_id: productId, category: rows[0] };
}

async function removeCategory(productId, categoryId, actor, context) {
  await assertCanManage(actor, productId);
  const product = await repository.findById(productConfig, productId, { includeInactive: true });
  if (!product) throw errors.notFound("Producto no encontrado");
  const beforeRows = await query(
    `SELECT * FROM tbd_products_categories
      WHERE product_id = :productId AND category_id = :categoryId AND status = true`,
    { productId, categoryId }
  );
  if (!beforeRows.length) throw errors.notFound("La relación producto-categoría no existe o ya está inactiva");
  const rows = await withContext(
    { actorId: actor.id, actorRole: actor.role, requestId: context.requestId, clientIp: context.ip },
    (transaction) => query(
      `UPDATE tbd_products_categories SET status = false, last_update = now()
        WHERE product_id = :productId AND category_id = :categoryId AND status = true
        RETURNING *`,
      { productId, categoryId },
      transaction
    )
  );
  if (!rows.length) throw errors.notFound("La relación producto-categoría no existe o ya está inactiva");
  await context.audit?.({
    operation: "UPDATE", resource: "products_categories", recordId: `${categoryId}:${productId}`,
    description: `Categoría ${categoryId} desasignada del producto ${productId}`, before: beforeRows[0], after: rows[0]
  });
  return { product_id: productId, category_id: categoryId, deleted: true, mode: "soft_delete" };
}

async function addProvider(productId, data, actor, context) {
  if (!isElevated(actor)) throw errors.forbidden("Solo administración puede asociar proveedores");
  const product = await repository.findById(productConfig, productId, { includeInactive: true });
  if (!product) throw errors.notFound("Producto no encontrado");
  if (!product.status) throw errors.conflict("No se pueden asociar proveedores a un producto inactivo");
  const users = await query(
    "SELECT id FROM tb_users WHERE id = :id AND role = 'seller' AND status = true",
    { id: data.user_id }
  );
  if (!users.length) throw errors.unprocessable("El proveedor debe ser una cuenta seller activa");
  const ownership = data.type_ownership || "Reseller";
  if (ownership === "Owner") {
    const owners = await query(
      `SELECT user_id FROM tbd_products_users_providers
        WHERE product_id = :productId AND type_ownership = 'Owner' AND status = true AND user_id <> :userId`,
      { productId, userId: data.user_id }
    );
    if (owners.length) throw errors.conflict("El producto ya tiene un propietario activo");
  }
  const rows = await withContext(
    { actorId: actor.id, actorRole: actor.role, requestId: context.requestId, clientIp: context.ip },
    (transaction) => query(
      `INSERT INTO tbd_products_users_providers
         (user_id, product_id, type_ownership, status, avalaible_date)
       VALUES (:userId, :productId, :ownership, true, COALESCE(:availableDate, now()))
       ON CONFLICT (user_id, product_id)
       DO UPDATE SET type_ownership = EXCLUDED.type_ownership, status = true,
                     avalaible_date = EXCLUDED.avalaible_date, last_update = now()
       RETURNING user_id, product_id, type_ownership, status, avalaible_date`,
      { userId: data.user_id, productId, ownership, availableDate: data.avalaible_date ?? null },
      transaction
    )
  );
  await context.audit?.({
    operation: "CREATE", resource: "products_providers", recordId: `${data.user_id}:${productId}`,
    description: `Proveedor asociado al producto ${productId}`,
    after: { user_id: data.user_id, product_id: productId, type_ownership: ownership }
  });
  return rows[0];
}

async function updateProvider(productId, userId, data, actor, context) {
  if (!isElevated(actor)) throw errors.forbidden("Solo administración puede actualizar la relación de proveedores");
  const currentRows = await query(
    `SELECT user_id, product_id, type_ownership, status, avalaible_date
       FROM tbd_products_users_providers WHERE product_id = :productId AND user_id = :userId`,
    { productId, userId }
  );
  if (!currentRows.length) throw errors.notFound("Relación de proveedor no encontrada");
  if (data.type_ownership === "Owner" && currentRows[0].type_ownership !== "Owner") {
    const owners = await query(
      `SELECT user_id FROM tbd_products_users_providers
        WHERE product_id = :productId AND type_ownership = 'Owner' AND status = true`,
      { productId }
    );
    if (owners.some((row) => Number(row.user_id) !== Number(userId))) {
      throw errors.conflict("El producto ya tiene un propietario activo");
    }
  }
  const relinquishesActiveOwner = currentRows[0].type_ownership === "Owner" && currentRows[0].status &&
    (data.status === false || (data.type_ownership !== undefined && data.type_ownership !== "Owner"));
  if (relinquishesActiveOwner) {
    const alternatives = await query(
      `SELECT count(*)::int AS total FROM tbd_products_users_providers
        WHERE product_id = :productId AND type_ownership = 'Owner'
          AND status = true AND user_id <> :userId`,
      { productId, userId }
    );
    if (!alternatives[0].total) throw errors.conflict("No se puede desactivar el único propietario activo del producto");
  }
  const rows = await withContext(
    { actorId: actor.id, actorRole: actor.role, requestId: context.requestId, clientIp: context.ip },
    (transaction) => query(
      `UPDATE tbd_products_users_providers
          SET type_ownership = COALESCE(:ownership, type_ownership),
              status = COALESCE(:status, status),
              avalaible_date = COALESCE(:availableDate, avalaible_date),
              last_update = now()
        WHERE product_id = :productId AND user_id = :userId
        RETURNING user_id, product_id, type_ownership, status, avalaible_date`,
      {
        productId, userId, ownership: data.type_ownership ?? null,
        status: data.status ?? null, availableDate: data.avalaible_date ?? null
      },
      transaction
    )
  );
  await context.audit?.({
    operation: "UPDATE", resource: "products_providers", recordId: `${userId}:${productId}`,
    description: `Relación de proveedor actualizada para producto ${productId}`,
    before: currentRows[0], after: rows[0]
  });
  return rows[0];
}

async function removeProvider(productId, userId, actor, context) {
  if (!isElevated(actor)) throw errors.forbidden("Solo administración puede desactivar proveedores");
  const currentRows = await query(
    `SELECT user_id, product_id, type_ownership, status
       FROM tbd_products_users_providers WHERE product_id = :productId AND user_id = :userId AND status = true`,
    { productId, userId }
  );
  if (!currentRows.length) throw errors.notFound("Relación de proveedor activa no encontrada");
  if (currentRows[0].type_ownership === "Owner") {
    const alternatives = await query(
      `SELECT count(*)::int AS total FROM tbd_products_users_providers
        WHERE product_id = :productId AND type_ownership = 'Owner'
          AND status = true AND user_id <> :userId`,
      { productId, userId }
    );
    if (!alternatives[0].total) throw errors.conflict("No se puede desactivar el único propietario activo del producto");
  }
  const rows = await withContext(
    { actorId: actor.id, actorRole: actor.role, requestId: context.requestId, clientIp: context.ip },
    (transaction) => query(
      `UPDATE tbd_products_users_providers SET status = false, last_update = now()
        WHERE product_id = :productId AND user_id = :userId RETURNING user_id, product_id, type_ownership, status`,
      { productId, userId },
      transaction
    )
  );
  await context.audit?.({
    operation: "UPDATE", resource: "products_providers", recordId: `${userId}:${productId}`,
    description: `Proveedor desactivado para producto ${productId}`, before: currentRows[0], after: rows[0]
  });
  return { product_id: productId, user_id: userId, deleted: true, mode: "soft_delete" };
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
  assertCanManage,
  assignCategory,
  removeCategory,
  addProvider,
  updateProvider,
  removeProvider
};
