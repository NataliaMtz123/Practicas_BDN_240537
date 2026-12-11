"use strict";

const { query, withContext } = require("../db/postgres");
const { errors } = require("../utils/errors");
const { resources } = require("../config/resources");
const repository = require("../repositories/base.repository");
const { isElevated, isOperations } = require("./access");
const ordersService = require("./orders.service");

// El token del proveedor se persiste, pero no debe volver al cliente.
const USER_PAYMENT_METHOD_RETURNING = `id, user_id, payment_method_type_id, provider, label, last_four,
  is_default, status, creation_date, last_update`;

const PUBLIC_RESOURCES = new Set([
  "paymentMethodTypes", "paymentMethods", "productsCategories", "productsProviders"
]);

const SUPPORT_ONLY = new Set([
  "paymentTransactions", "cancellationItems", "returnItems"
]);

async function list(key, queryParams = {}, actor) {
  if (!resources[key]) throw errors.notFound("Recurso no encontrado");
  const config = resources[key];
  const scoped = { ...queryParams };

  if (!PUBLIC_RESOURCES.has(key) && !actor) throw errors.unauthorized();
  if (SUPPORT_ONLY.has(key) && !isOperations(actor)) throw errors.forbidden();

  if (key === "wishlist") {
    if (!isElevated(actor)) scoped.user_id = actor.id;
    else if (queryParams.user_id) scoped.user_id = queryParams.user_id;
  }
  if (key === "userPaymentMethods") {
    if (!isElevated(actor)) scoped.user_id = actor.id;
  }
  if (key === "addressComponents") {
    if (!isElevated(actor)) {
      const addressId = Number(queryParams.address_id);
      if (!Number.isInteger(addressId)) throw errors.badRequest("address_id es obligatorio");
      const owns = await query(
        "SELECT 1 FROM tb_user_addresses WHERE id = :addressId AND user_id = :userId",
        { addressId, userId: actor.id }
      );
      if (!owns.length) throw errors.forbidden();
    }
  }
  if (key === "orderItems") {
    const orderId = Number(queryParams.buyer_order_id);
    if (!Number.isInteger(orderId)) throw errors.badRequest("buyer_order_id es obligatorio");
    await ordersService.getById(orderId, actor, { includeItems: false });
    scoped.buyer_order_id = orderId;
  }
  if (key === "paymentTransactions") {
    if (queryParams.payment_id) {
      const payment = await query("SELECT id FROM tb_payments WHERE id = :id", { id: Number(queryParams.payment_id) });
      if (!payment.length) throw errors.notFound("Pago no encontrado");
    }
  }

  return repository.list(config, scoped);
}

async function addWishlist(productId, actor, context) {
  if (!actor) throw errors.unauthorized();
  const product = await query("SELECT id, name FROM tb_products WHERE id = :id AND status = true", { id: productId });
  if (!product.length) throw errors.notFound("Producto no encontrado");
  const row = await withContext(
    { actorId: actor.id, actorRole: actor.role, requestId: context.requestId, clientIp: context.ip },
    (transaction) => query(
      `INSERT INTO tbd_users_wishlist_products (user_id, product_id)
       VALUES (:userId, :productId)
       ON CONFLICT (user_id, product_id) DO UPDATE SET status = true
       RETURNING *`,
      { userId: actor.id, productId },
      transaction
    )
  );
  await context.audit?.({
    operation: "CREATE", resource: "wishlist", recordId: `${actor.id}:${productId}`,
    description: `Producto ${productId} agregado a favoritos`
  });
  return row[0];
}

async function removeWishlist(productId, actor, context) {
  if (!actor) throw errors.unauthorized();
  const row = await withContext(
    { actorId: actor.id, actorRole: actor.role, requestId: context.requestId, clientIp: context.ip },
    (transaction) => query(
      `UPDATE tbd_users_wishlist_products SET status = false
        WHERE user_id = :userId AND product_id = :productId
        RETURNING *`,
      { userId: actor.id, productId },
      transaction
    )
  );
  if (!row.length) throw errors.notFound("El producto no está en favoritos");
  await context.audit?.({
    operation: "DELETE", resource: "wishlist", recordId: `${actor.id}:${productId}`,
    description: `Producto ${productId} eliminado de favoritos`
  });
  return { product_id: productId, deleted: true, mode: "soft_delete" };
}

async function userPaymentMethods(userId, actor, queryParams = {}) {
  if (!isElevated(actor) && Number(actor.id) !== Number(userId)) throw errors.forbidden();
  return repository.list(resources.userPaymentMethods, { ...queryParams, user_id: userId });
}

async function addUserPaymentMethod(userId, data, actor, context) {
  if (!isElevated(actor) && Number(actor.id) !== Number(userId)) throw errors.forbidden();
  const user = await query("SELECT id FROM tb_users WHERE id = :userId AND status = true", { userId });
  if (!user.length) throw errors.notFound("Usuario no encontrado");
  const type = await query(
    "SELECT id FROM tbc_payment_methods_types WHERE id = :id AND status = true",
    { id: data.payment_method_type_id }
  );
  if (!type.length) throw errors.unprocessable("Tipo de método de pago no válido");

  const row = await withContext(
    { actorId: actor.id, actorRole: actor.role, requestId: context.requestId, clientIp: context.ip },
    async (transaction) => {
      if (data.is_default) {
        await query(
          "UPDATE tbd_user_payment_methods SET is_default = false WHERE user_id = :userId",
          { userId },
          transaction
        );
      }
      const rows = await query(
        `INSERT INTO tbd_user_payment_methods
           (user_id, payment_method_type_id, provider, provider_method_ref, label, last_four, is_default)
         VALUES (:userId, :typeId, :provider, :reference, :label, :lastFour, COALESCE(:isDefault, false))
         ON CONFLICT (provider, provider_method_ref) DO NOTHING
         RETURNING ${USER_PAYMENT_METHOD_RETURNING}`,
        {
          userId,
          typeId: data.payment_method_type_id,
          provider: data.provider,
          reference: data.provider_method_ref,
          label: data.label ?? null,
          lastFour: data.last_four ?? null,
          isDefault: data.is_default
        },
        transaction
      );
      if (!rows.length) throw errors.conflict("El método de pago ya está registrado");
      return rows[0];
    }
  );
  await context.audit?.({
    operation: "CREATE", resource: "user_payment_methods", recordId: row.id,
    description: `Método de pago registrado para el usuario ${userId}`,
    after: { id: row.id, provider: row.provider, label: row.label }
  });
  return row;
}

async function removeUserPaymentMethod(userId, id, actor, context) {
  if (!isElevated(actor) && Number(actor.id) !== Number(userId)) throw errors.forbidden();
  const rows = await withContext(
    { actorId: actor.id, actorRole: actor.role, requestId: context.requestId, clientIp: context.ip },
    (transaction) => query(
      `UPDATE tbd_user_payment_methods
          SET status = false, is_default = false, last_update = now()
        WHERE id = :id AND user_id = :userId
        RETURNING *`,
      { id, userId },
      transaction
    )
  );
  if (!rows.length) throw errors.notFound("Método de pago no encontrado");
  await context.audit?.({
    operation: "DELETE", resource: "user_payment_methods", recordId: id,
    description: `Método de pago ${id} desactivado para el usuario ${userId}`
  });
  return { id, user_id: userId, deleted: true, mode: "soft_delete" };
}

async function updateUserPaymentMethod(userId, id, data, actor, context) {
  if (!isElevated(actor) && Number(actor.id) !== Number(userId)) throw errors.forbidden();
  const currentRows = await query(
    `SELECT id, user_id, label, is_default, status
       FROM tbd_user_payment_methods WHERE id = :id AND user_id = :userId`,
    { id, userId }
  );
  if (!currentRows.length) throw errors.notFound("Método de pago no encontrado");
  if (!currentRows[0].status) throw errors.conflict("El método de pago está inactivo");
  const row = await withContext(
    { actorId: actor.id, actorRole: actor.role, requestId: context.requestId, clientIp: context.ip },
    async (transaction) => {
      if (data.is_default === true) {
        await query(
          "UPDATE tbd_user_payment_methods SET is_default = false WHERE user_id = :userId AND status = true",
          { userId },
          transaction
        );
      }
      const rows = await query(
        `UPDATE tbd_user_payment_methods
            SET label = CASE WHEN :hasLabel THEN :label ELSE label END,
                is_default = COALESCE(:isDefault, is_default), last_update = now()
          WHERE id = :id AND user_id = :userId AND status = true
          RETURNING id, user_id, payment_method_type_id, provider, label, last_four,
                    is_default, status, creation_date, last_update`,
        {
          id, userId, hasLabel: Object.hasOwn(data, "label"),
          label: data.label ?? null, isDefault: data.is_default ?? null
        },
        transaction
      );
      return rows[0];
    }
  );
  await context.audit?.({
    operation: "UPDATE", resource: "user_payment_methods", recordId: id,
    description: `Método de pago actualizado para el usuario ${userId}`,
    before: currentRows[0], after: row
  });
  return row;
}

module.exports = {
  list,
  addWishlist,
  removeWishlist,
  userPaymentMethods,
  addUserPaymentMethod,
  updateUserPaymentMethod,
  removeUserPaymentMethod,
  USER_PAYMENT_METHOD_RETURNING,
  PUBLIC_RESOURCES
};
