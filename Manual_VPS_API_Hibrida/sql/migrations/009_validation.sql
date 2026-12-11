-- ============================================================================
-- 009_validation.sql · Verificación posterior a migración y seed
-- Devuelve resultados legibles; no modifica datos de negocio.
-- ============================================================================

-- 1. Inventario de las 25 tablas y sus conteos reales.
SELECT 'tb_users' AS tabla, count(*) AS filas FROM tb_users
UNION ALL SELECT 'tb_people', count(*) FROM tb_people
UNION ALL SELECT 'tbc_categories', count(*) FROM tbc_categories
UNION ALL SELECT 'tb_products', count(*) FROM tb_products
UNION ALL SELECT 'tbc_payment_methods_types', count(*) FROM tbc_payment_methods_types
UNION ALL SELECT 'tb_payment_methods', count(*) FROM tb_payment_methods
UNION ALL SELECT 'tb_user_addresses', count(*) FROM tb_user_addresses
UNION ALL SELECT 'tb_orders', count(*) FROM tb_orders
UNION ALL SELECT 'tb_carts', count(*) FROM tb_carts
UNION ALL SELECT 'tbd_products_categories', count(*) FROM tbd_products_categories
UNION ALL SELECT 'tbd_products_users_providers', count(*) FROM tbd_products_users_providers
UNION ALL SELECT 'tbd_users_wishlist_products', count(*) FROM tbd_users_wishlist_products
UNION ALL SELECT 'tbd_cart_items', count(*) FROM tbd_cart_items
UNION ALL SELECT 'tbd_order_items', count(*) FROM tbd_order_items
UNION ALL SELECT 'tbd_address_components', count(*) FROM tbd_address_components
UNION ALL SELECT 'tb_shipments', count(*) FROM tb_shipments
UNION ALL SELECT 'tb_order_cancellations', count(*) FROM tb_order_cancellations
UNION ALL SELECT 'tbd_cancellation_items', count(*) FROM tbd_cancellation_items
UNION ALL SELECT 'tb_returns', count(*) FROM tb_returns
UNION ALL SELECT 'tbd_return_items', count(*) FROM tbd_return_items
UNION ALL SELECT 'tb_payments', count(*) FROM tb_payments
UNION ALL SELECT 'tb_refunds', count(*) FROM tb_refunds
UNION ALL SELECT 'tb_payment_transaction', count(*) FROM tb_payment_transaction
UNION ALL SELECT 'tbd_user_payment_methods', count(*) FROM tbd_user_payment_methods
UNION ALL SELECT 'tb_logs', count(*) FROM tb_logs
ORDER BY tabla;

-- 2. Cobertura de los siete roles (not_registered no tiene fila).
SELECT role, count(*) AS cuentas,
       count(*) FILTER (WHERE status) AS activas
FROM tb_users
GROUP BY role
ORDER BY role;

-- 3. Identidades de demostración.
SELECT id, email, nickname, role, status, password_algo,
       (legacy_password_md5 IS NULL) AS sin_md5,
       (password_hash IS NOT NULL) AS con_hash_seguro
FROM tb_users
WHERE email LIKE '%@demo.local'
ORDER BY role, email;

-- 4. Órdenes y totales coherentes con sus partidas.
SELECT o.id, o.key, o.total_products, o.subtotal, o.total_cost,
       count(i.id) AS partidas_reales,
       COALESCE(sum(i.subtotal), 0) AS suma_partidas,
       (o.total_products = count(i.id)) AS total_products_ok,
       (o.subtotal = COALESCE(sum(i.subtotal), 0)) AS subtotal_ok
FROM tb_orders o
LEFT JOIN tbd_order_items i ON i.buyer_order_id = o.id
GROUP BY o.id
ORDER BY o.id;

-- 5. Integridad de tbd_cart_items contra proveedor-producto.
SELECT count(*) AS carritos_invalidos
FROM tbd_cart_items ci
LEFT JOIN tbd_products_users_providers p
  ON p.user_id = ci.provider_id AND p.product_id = ci.product_id
WHERE p.user_id IS NULL;

-- 6. Referencias huérfanas principales.
SELECT 'tb_people→tb_users' AS relacion, count(*) AS huerfanos
FROM tb_people p LEFT JOIN tb_users u ON u.id = p.user_id WHERE u.id IS NULL
UNION ALL
SELECT 'tb_orders→tb_users', count(*)
FROM tb_orders o LEFT JOIN tb_users u ON u.id = o.user_id WHERE u.id IS NULL
UNION ALL
SELECT 'tbd_order_items→tb_orders', count(*)
FROM tbd_order_items i LEFT JOIN tb_orders o ON o.id = i.buyer_order_id WHERE o.id IS NULL
UNION ALL
SELECT 'tb_shipments→tb_orders', count(*)
FROM tb_shipments s LEFT JOIN tb_orders o ON o.id = s.buyer_order_id WHERE o.id IS NULL;

-- 7. Triggers y vistas desplegados.
SELECT count(*) FILTER (WHERE tgname LIKE 'trg_u3_audit_%') AS triggers_auditoria,
       count(*) FILTER (WHERE tgname LIKE 'trg_u3_touch_%') AS triggers_timestamp
FROM pg_trigger
WHERE NOT tgisinternal;

SELECT count(*) AS vistas_u3
FROM information_schema.views
WHERE table_schema = 'public'
  AND (table_name LIKE 'vw_trazabilidad_%'
       OR table_name LIKE 'vw_practica04_%'
       OR table_name IN ('vw_analisis_usuarios_demografico', 'vw_total_products_by_category'));

-- 8. Claves de idempotencia duplicadas (debe devolver 0 filas).
SELECT idempotency_key, count(*)
FROM tb_orders
WHERE idempotency_key IS NOT NULL
GROUP BY idempotency_key
HAVING count(*) > 1;

-- 9. Bitácora reciente generada por triggers (debe haber eventos tras el seed).
SELECT engine, operation, outcome, count(*) AS eventos,
       min(occurred_at) AS primer_evento, max(occurred_at) AS ultimo_evento
FROM tb_logs
GROUP BY engine, operation, outcome
ORDER BY eventos DESC;
