"use strict";

/**
 * Validaciones contra PostgreSQL. GraphQL sigue siendo un servicio NoSQL para
 * lectura/escritura de documentos, pero reutiliza el catálogo relacional para
 * comprobar que usuarios, productos y pedidos existen antes de escribir.
 */
function createSqlGateway(pool) {
  function available() {
    return Boolean(pool);
  }

  async function user(userId) {
    if (!pool) return null;
    const result = await pool.query(
      "SELECT id, email, nickname, role, status FROM public.tb_users WHERE id = $1",
      [userId]
    );
    return result.rows[0] || null;
  }

  async function product(productId) {
    if (!pool) return null;
    const result = await pool.query(
      "SELECT id, sku, name, status FROM public.tb_products WHERE id = $1",
      [productId]
    );
    return result.rows[0] || null;
  }

  async function order(orderId) {
    if (!pool) return null;
    const result = await pool.query(
      `SELECT id, user_id, status, status_string, fulfillment_status
         FROM public.tb_orders
        WHERE id = $1`,
      [orderId]
    );
    return result.rows[0] || null;
  }

  async function productProvider(productId) {
    if (!pool) return null;
    const result = await pool.query(
      `SELECT user_id
         FROM public.tbd_products_users_providers
        WHERE product_id = $1 AND status = true
        ORDER BY CASE type_ownership WHEN 'Owner' THEN 0 ELSE 1 END
        LIMIT 1`,
      [productId]
    );
    return result.rows[0]?.user_id ?? null;
  }

  async function purchased(userId, productId) {
    if (!pool) return false;
    const result = await pool.query(
      `SELECT 1
         FROM public.tbd_order_items i
         JOIN public.tb_orders o ON o.id = i.buyer_order_id
        WHERE i.product_id = $1
          AND o.user_id = $2
          AND o.status_string IN ('Payed','Sended','Delivered','Attended')
        LIMIT 1`,
      [productId, userId]
    );
    return result.rowCount > 0;
  }

  async function sellerOwnsOrder(sellerId, orderId) {
    if (!pool) return false;
    const result = await pool.query(
      `SELECT 1
         FROM public.tbd_order_items
        WHERE buyer_order_id = $1 AND provider_id = $2
        LIMIT 1`,
      [orderId, sellerId]
    );
    return result.rowCount > 0;
  }

  async function orderSellers(orderId) {
    if (!pool) return [];
    const result = await pool.query(
      `SELECT DISTINCT provider_id
         FROM public.tbd_order_items
        WHERE buyer_order_id = $1 AND provider_id IS NOT NULL`,
      [orderId]
    );
    return result.rows.map((row) => row.provider_id);
  }

  return { available, user, product, order, productProvider, purchased, sellerOwnsOrder, orderSellers };
}

module.exports = { createSqlGateway };
