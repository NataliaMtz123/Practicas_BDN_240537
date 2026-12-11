"use strict";

const { query, withContext } = require("../db/postgres");
const { errors } = require("../utils/errors");
const { assertSelfOrElevated } = require("./access");
const productsService = require("./products.service");
const ordersService = require("./orders.service");

async function getOrCreateCart(userId, transaction = null) {
  const found = await query(
    "SELECT * FROM tb_carts WHERE user_id = :userId",
    { userId },
    transaction
  );
  if (found.length) {
    if (!found[0].status) {
      await query(
        "UPDATE tb_carts SET status = true, last_update = now() WHERE id = :id",
        { id: found[0].id },
        transaction
      );
      found[0].status = true;
    }
    return found[0];
  }
  const rows = await query(
    "INSERT INTO tb_carts (user_id) VALUES (:userId) RETURNING *",
    { userId },
    transaction
  );
  return rows[0];
}

async function cartDetail(cart) {
  const items = await query(
    `SELECT ci.cart_id, ci.provider_id, ci.product_id, ci.quantity, ci.creation_date,
            p.sku, p.name, p.current_price, p.current_stock, p.status AS product_status,
            u.nickname AS provider_nickname, u.email AS provider_email,
            (p.current_price * ci.quantity) AS line_total
       FROM tbd_cart_items ci
       JOIN tb_products p ON p.id = ci.product_id
       JOIN tb_users u ON u.id = ci.provider_id
      WHERE ci.cart_id = :cartId
      ORDER BY ci.creation_date`,
    { cartId: cart.id }
  );
  const subtotal = items.reduce((sum, item) => sum + Number(item.line_total || 0), 0);
  return {
    ...cart,
    items,
    summary: {
      lines: items.length,
      units: items.reduce((sum, item) => sum + item.quantity, 0),
      subtotal: Number(subtotal.toFixed(2))
    }
  };
}

async function get(userId, actor) {
  assertSelfOrElevated(actor, userId);
  const cart = await getOrCreateCart(userId);
  return cartDetail(cart);
}

async function addItem(userId, data, actor, context) {
  assertSelfOrElevated(actor, userId);
  if (!["buyer", "common", "seller", "admin", "superadmin"].includes(actor.role)) {
    throw errors.forbidden("Rol sin acceso al carrito");
  }
  const product = await productsService.getById(data.product_id);
  if (!product.status) throw errors.unprocessable("El producto está inactivo");
  if (product.current_stock < data.quantity) {
    throw errors.conflict("Existencia insuficiente", {
      requested: data.quantity, available: product.current_stock
    });
  }
  const provider = product.providers.find((p) => p.status);
  if (!provider) throw errors.conflict("El producto no tiene proveedor activo");

  const cart = await withContext(
    { actorId: actor.id, actorRole: actor.role, requestId: context.requestId, clientIp: context.ip },
    async (transaction) => {
      const current = await getOrCreateCart(userId, transaction);
      await query(
        `INSERT INTO tbd_cart_items (cart_id, provider_id, product_id, quantity)
         VALUES (:cartId, :providerId, :productId, :quantity)
         ON CONFLICT (cart_id, provider_id, product_id)
         DO UPDATE SET quantity = tbd_cart_items.quantity + EXCLUDED.quantity`,
        {
          cartId: current.id,
          providerId: provider.user_id,
          productId: data.product_id,
          quantity: data.quantity
        },
        transaction
      );
      return current;
    }
  );
  await context.audit?.({
    operation: "CREATE", resource: "carts", recordId: cart.id,
    description: `Producto ${data.product_id} agregado al carrito del usuario ${userId}`,
    after: { product_id: data.product_id, quantity: data.quantity }
  });
  return cartDetail(cart);
}

async function updateItem(userId, productId, quantity, actor, context) {
  assertSelfOrElevated(actor, userId);
  const product = await productsService.getById(productId);
  if (product.current_stock < quantity) {
    throw errors.conflict("Existencia insuficiente", { requested: quantity, available: product.current_stock });
  }
  const cartRows = await query("SELECT * FROM tb_carts WHERE user_id = :userId", { userId });
  if (!cartRows.length) throw errors.notFound("Carrito no encontrado");
  const rows = await withContext(
    { actorId: actor.id, actorRole: actor.role, requestId: context.requestId, clientIp: context.ip },
    (transaction) => query(
      `UPDATE tbd_cart_items SET quantity = :quantity
        WHERE cart_id = :cartId AND product_id = :productId
        RETURNING *`,
      { quantity, cartId: cartRows[0].id, productId },
      transaction
    )
  );
  if (!rows.length) throw errors.notFound("El producto no está en el carrito");
  await context.audit?.({
    operation: "UPDATE", resource: "carts", recordId: cartRows[0].id,
    description: `Cantidad actualizada en carrito: producto ${productId} → ${quantity}`
  });
  return cartDetail(cartRows[0]);
}

async function removeItem(userId, productId, actor, context) {
  assertSelfOrElevated(actor, userId);
  const cartRows = await query("SELECT * FROM tb_carts WHERE user_id = :userId", { userId });
  if (!cartRows.length) throw errors.notFound("Carrito no encontrado");
  const rows = await withContext(
    { actorId: actor.id, actorRole: actor.role, requestId: context.requestId, clientIp: context.ip },
    (transaction) => query(
      `DELETE FROM tbd_cart_items
        WHERE cart_id = :cartId AND product_id = :productId
        RETURNING *`,
      { cartId: cartRows[0].id, productId },
      transaction
    )
  );
  if (!rows.length) throw errors.notFound("El producto no está en el carrito");
  await context.audit?.({
    operation: "DELETE", resource: "carts", recordId: cartRows[0].id,
    description: `Producto ${productId} eliminado del carrito`
  });
  return cartDetail(cartRows[0]);
}

async function checkout(userId, payload, actor, context) {
  assertSelfOrElevated(actor, userId);
  const cartRows = await query("SELECT * FROM tb_carts WHERE user_id = :userId AND status = true", { userId });
  if (!cartRows.length) throw errors.notFound("Carrito activo no encontrado");
  const items = await query(
    "SELECT product_id, quantity FROM tbd_cart_items WHERE cart_id = :cartId ORDER BY product_id",
    { cartId: cartRows[0].id }
  );
  if (!items.length) throw errors.unprocessable("El carrito está vacío");

  const result = await ordersService.create({
    items: items.map((item) => ({ product_id: item.product_id, quantity: item.quantity })),
    shipping_cost: payload.shipping_cost,
    address_id: payload.address_id,
    idempotency_key: payload.idempotency_key
  }, { ...actor, id: userId }, context);

  await withContext(
    { actorId: actor.id, actorRole: actor.role, requestId: context.requestId, clientIp: context.ip },
    (transaction) => query("DELETE FROM tbd_cart_items WHERE cart_id = :cartId", { cartId: cartRows[0].id }, transaction)
  );
  return result;
}

module.exports = { get, addItem, updateItem, removeItem, checkout, getOrCreateCart, cartDetail };
