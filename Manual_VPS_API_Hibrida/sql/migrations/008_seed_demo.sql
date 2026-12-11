-- ============================================================================
-- 008_seed_demo.sql · Identidades y datos mínimos verificables
--
-- NO es una simulación masiva. Sirve para demostrar los siete roles, el acceso
-- a recursos ajenos con dos usuarios del mismo rol y las operaciones híbridas.
-- La contraseña se inyecta de forma segura mediante la variable de sesión
-- app.seed_demo_password (definida por run_migrations.js desde SEED_DEMO_PASSWORD
-- únicamente en entornos de prueba autorizados). Nunca se fija en código.
-- Se usa crypt()/bcrypt de pgcrypto, compatible con bcryptjs.
-- ============================================================================

DO $$
DECLARE
  v_demo_password text := NULLIF(current_setting('app.seed_demo_password', true), '');
BEGIN
  IF v_demo_password IS NULL OR length(v_demo_password) < 8 THEN
    RAISE EXCEPTION 'Defina SEED_DEMO_PASSWORD (>= 8 caracteres) en entorno de pruebas autorizado antes de ejecutar 008_seed_demo.sql';
  END IF;

  WITH datos(email, nickname, role, given_names, family_names) AS (
    VALUES
      ('superadmin@demo.local', 'u3_superadmin', 'superadmin', 'Sofía',   'Administradora'),
      ('admin@demo.local',      'u3_admin',      'admin',      'Andrés',  'Operador'),
      ('seller1@demo.local',    'u3_seller1',    'seller',     'Sara',    'Vendedora Uno'),
      ('seller2@demo.local',    'u3_seller2',    'seller',     'Sergio',  'Vendedor Dos'),
      ('buyer1@demo.local',     'u3_buyer1',     'buyer',      'Bruno',   'Comprador Uno'),
      ('buyer2@demo.local',     'u3_buyer2',     'buyer',      'Beatriz', 'Compradora Dos'),
      ('support@demo.local',    'u3_support',    'support',    'Paula',   'Soporte'),
      ('common@demo.local',     'u3_common',     'common',     'Carla',   'Usuaria Común')
  ), insertados AS (
    INSERT INTO tb_users (email, nickname, password_hash, password_algo, role)
    SELECT email, nickname, crypt(v_demo_password, gen_salt('bf', 12)), 'bcrypt', role::u3_business_role
    FROM datos
    ON CONFLICT (email) DO NOTHING
    RETURNING id, email
  )
  INSERT INTO tb_people (user_id, given_names, family_names, phone, country_code)
  SELECT u.id, d.given_names, d.family_names,
         '771' || lpad((1000000 + u.id)::text, 7, '0'), 'MX'
  FROM tb_users u
  JOIN datos d ON d.email = u.email
  WHERE NOT EXISTS (SELECT 1 FROM tb_people p WHERE p.user_id = u.id);
END $$;

INSERT INTO tbc_payment_methods_types (code, description) VALUES
  ('CARD', 'Tarjeta bancaria'),
  ('SPEI', 'Transferencia SPEI'),
  ('CASH', 'Pago en efectivo'),
  ('WALLET', 'Monedero electrónico')
ON CONFLICT (code) DO NOTHING;

INSERT INTO tb_payment_methods (name, description) VALUES
  ('Tarjeta de crédito', 'Pago con tarjeta bancaria'),
  ('Tarjeta de débito', 'Pago con tarjeta de débito'),
  ('Transferencia', 'Transferencia bancaria SPEI'),
  ('Efectivo', 'Pago contra entrega')
ON CONFLICT (name) DO NOTHING;

INSERT INTO tbc_categories (name, description, sup_id_category) VALUES
  ('Electrónica', 'Dispositivos y accesorios', NULL),
  ('Ropa', 'Prendas y accesorios', NULL),
  ('Hogar', 'Artículos para el hogar', NULL),
  ('Deportes', 'Equipo deportivo', NULL),
  ('Libros', 'Libros y material didáctico', NULL)
ON CONFLICT (name) DO NOTHING;

WITH productos(sku, name, description, price, stock, seller_email, category) AS (
  VALUES
    ('U3-ELEC-001', 'Audífonos inalámbricos', 'Audífonos Bluetooth con estuche de carga', 899.00, 120, 'seller1@demo.local', 'Electrónica'),
    ('U3-ELEC-002', 'Teclado mecánico', 'Teclado USB con retroiluminación', 1299.50, 45, 'seller1@demo.local', 'Electrónica'),
    ('U3-HOG-001', 'Lámpara de escritorio', 'Lámpara LED regulable', 349.90, 80, 'seller1@demo.local', 'Hogar'),
    ('U3-ROP-001', 'Chamarra impermeable', 'Chamarra ligera para lluvia', 749.00, 60, 'seller2@demo.local', 'Ropa'),
    ('U3-DEP-001', 'Balón de fútbol', 'Balón oficial tamaño 5', 499.00, 200, 'seller2@demo.local', 'Deportes'),
    ('U3-LIB-001', 'Bases de Datos en la Nube', 'Material de apoyo de la asignatura', 399.00, 35, 'seller2@demo.local', 'Libros')
), ins AS (
  INSERT INTO tb_products (sku, name, description, current_price, current_stock)
  SELECT sku, name, description, price, stock FROM productos
  ON CONFLICT (sku) DO NOTHING
  RETURNING id, sku
)
INSERT INTO tbd_products_users_providers (user_id, product_id, type_ownership, avalaible_date)
SELECT u.id, p.id, 'Owner'::u3_ownership_type, now()
FROM productos d
JOIN tb_products p ON p.sku = d.sku
JOIN tb_users u ON u.email = d.seller_email
ON CONFLICT (user_id, product_id) DO NOTHING;

INSERT INTO tbd_products_categories (category_id, product_id)
SELECT c.id, p.id
FROM tb_products p
JOIN tbc_categories c ON (
  (p.sku LIKE 'U3-ELEC-%' AND c.name = 'Electrónica') OR
  (p.sku LIKE 'U3-ROP-%'  AND c.name = 'Ropa') OR
  (p.sku LIKE 'U3-HOG-%'  AND c.name = 'Hogar') OR
  (p.sku LIKE 'U3-DEP-%'  AND c.name = 'Deportes') OR
  (p.sku LIKE 'U3-LIB-%'  AND c.name = 'Libros')
)
WHERE p.sku LIKE 'U3-%'
ON CONFLICT (category_id, product_id) DO NOTHING;

INSERT INTO tb_user_addresses (user_id, address_label, recipient_name, recipient_phone,
                               delivery_instructions, latitude, longitude, is_default)
SELECT u.id, 'Casa', p.given_names || ' ' || p.family_names,
       p.phone, 'Entregar en horario vespertino', 20.2833, -97.9667, true
FROM tb_users u
JOIN tb_people p ON p.user_id = u.id
WHERE u.email IN ('buyer1@demo.local', 'buyer2@demo.local')
  AND NOT EXISTS (SELECT 1 FROM tb_user_addresses a WHERE a.user_id = u.id);

INSERT INTO tb_carts (user_id)
SELECT id FROM tb_users WHERE email IN ('buyer1@demo.local', 'buyer2@demo.local')
ON CONFLICT (user_id) DO NOTHING;

INSERT INTO tb_orders (key, user_id, total_products, total_cost, status_string,
                       subtotal, shipping_cost, fulfillment_status, idempotency_key, hybrid_status)
SELECT 'U3-ORD-0001', u.id, 0, 0, 'Registered', 0, 99.00, 'Pending',
       'seed-order-0001', 'PENDING'
FROM tb_users u
WHERE u.email = 'buyer1@demo.local'
  AND NOT EXISTS (SELECT 1 FROM tb_orders o WHERE o.idempotency_key = 'seed-order-0001');

INSERT INTO tbd_order_items (buyer_order_id, product_id, provider_id, product_name, quantity, unit_price)
SELECT o.id, p.id, u.id, p.name, 2, p.current_price
FROM tb_orders o
JOIN tb_products p ON p.sku = 'U3-ELEC-001'
JOIN tb_users u ON u.email = 'seller1@demo.local'
WHERE o.idempotency_key = 'seed-order-0001'
  AND NOT EXISTS (SELECT 1 FROM tbd_order_items i WHERE i.buyer_order_id = o.id);

INSERT INTO tb_orders (key, user_id, total_products, total_cost, status_string,
                       subtotal, shipping_cost, fulfillment_status, idempotency_key, hybrid_status)
SELECT 'U3-ORD-0002', u.id, 0, 0, 'Registered', 0, 79.00, 'Pending',
       'seed-order-0002', 'PENDING'
FROM tb_users u
WHERE u.email = 'buyer2@demo.local'
  AND NOT EXISTS (SELECT 1 FROM tb_orders o WHERE o.idempotency_key = 'seed-order-0002');

INSERT INTO tbd_order_items (buyer_order_id, product_id, provider_id, product_name, quantity, unit_price)
SELECT o.id, p.id, u.id, p.name, 1, p.current_price
FROM tb_orders o
JOIN tb_products p ON p.sku = 'U3-DEP-001'
JOIN tb_users u ON u.email = 'seller2@demo.local'
WHERE o.idempotency_key = 'seed-order-0002'
  AND NOT EXISTS (SELECT 1 FROM tbd_order_items i WHERE i.buyer_order_id = o.id);

INSERT INTO tb_shipments (buyer_order_id, address_id, recipient_name, recipient_phone,
                          address_line_1, city, state_region, postal_code, country_code,
                          carrier, service_level, tracking_number, shipment_status, shipping_cost,
                          estimated_delivery_at)
SELECT o.id, a.id, a.recipient_name, a.recipient_phone, 'Av. Principal 100',
       'Xicotepec de Juárez', 'Puebla', '73080', 'MX', 'Paquetería Demo', 'Estándar',
       'U3-TRK-0001', 'Pending', 99.00, now() + interval '5 days'
FROM tb_orders o
JOIN tb_user_addresses a ON a.user_id = o.user_id AND a.is_default
WHERE o.idempotency_key = 'seed-order-0001'
  AND NOT EXISTS (SELECT 1 FROM tb_shipments s WHERE s.buyer_order_id = o.id);

CALL sp_reset_identities();
