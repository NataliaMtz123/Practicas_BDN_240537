-- ============================================================================
-- 005_views.sql ? Vistas adaptadas (31)
--
-- El respaldo MySQL solo conserva estructuras temporales de las vistas
-- (CREATE VIEW ... SELECT 1 AS ...), no su cuerpo original. Por ello las cinco
-- vistas vw_practica04_caso_* se reconstruyen con columnas equivalentes y las
-- vistas de trazabilidad se implementan sobre el esquema y la auditor?a reales.
-- Esta decisi?n se documenta en docs/modelo-relacional/Adaptacion_Base_Final.md.
-- ============================================================================


CREATE OR REPLACE VIEW vw_trazabilidad_usuarios AS
SELECT u.*,
       l.event_id,
       l.operation      AS log_operation,
       l.occurred_at    AS log_occurred_at,
       l.actor_id       AS log_actor_id,
       l.actor_role     AS log_actor_role,
       l.request_id     AS log_request_id,
       l.outcome        AS log_outcome
FROM tb_users AS u
LEFT JOIN tb_logs AS l
  ON l.table_name = 'tb_users'
 AND l.record_id = u.id::text;

CREATE OR REPLACE VIEW vw_trazabilidad_people AS
SELECT p.*,
       l.event_id,
       l.operation      AS log_operation,
       l.occurred_at    AS log_occurred_at,
       l.actor_id       AS log_actor_id,
       l.actor_role     AS log_actor_role,
       l.request_id     AS log_request_id,
       l.outcome        AS log_outcome
FROM tb_people AS p
LEFT JOIN tb_logs AS l
  ON l.table_name = 'tb_people'
 AND l.record_id = p.person_id::text;

CREATE OR REPLACE VIEW vw_trazabilidad_categorias AS
SELECT c.*,
       l.event_id,
       l.operation      AS log_operation,
       l.occurred_at    AS log_occurred_at,
       l.actor_id       AS log_actor_id,
       l.actor_role     AS log_actor_role,
       l.request_id     AS log_request_id,
       l.outcome        AS log_outcome
FROM tbc_categories AS c
LEFT JOIN tb_logs AS l
  ON l.table_name = 'tbc_categories'
 AND l.record_id = c.id::text;

CREATE OR REPLACE VIEW vw_trazabilidad_productos AS
SELECT p.*,
       l.event_id,
       l.operation      AS log_operation,
       l.occurred_at    AS log_occurred_at,
       l.actor_id       AS log_actor_id,
       l.actor_role     AS log_actor_role,
       l.request_id     AS log_request_id,
       l.outcome        AS log_outcome
FROM tb_products AS p
LEFT JOIN tb_logs AS l
  ON l.table_name = 'tb_products'
 AND l.record_id = p.id::text;

CREATE OR REPLACE VIEW vw_trazabilidad_payment_methods_types AS
SELECT t.*,
       l.event_id,
       l.operation      AS log_operation,
       l.occurred_at    AS log_occurred_at,
       l.actor_id       AS log_actor_id,
       l.actor_role     AS log_actor_role,
       l.request_id     AS log_request_id,
       l.outcome        AS log_outcome
FROM tbc_payment_methods_types AS t
LEFT JOIN tb_logs AS l
  ON l.table_name = 'tbc_payment_methods_types'
 AND l.record_id = t.id::text;

CREATE OR REPLACE VIEW vw_trazabilidad_payment_methods AS
SELECT m.*,
       l.event_id,
       l.operation      AS log_operation,
       l.occurred_at    AS log_occurred_at,
       l.actor_id       AS log_actor_id,
       l.actor_role     AS log_actor_role,
       l.request_id     AS log_request_id,
       l.outcome        AS log_outcome
FROM tb_payment_methods AS m
LEFT JOIN tb_logs AS l
  ON l.table_name = 'tb_payment_methods'
 AND l.record_id = m.id::text;

CREATE OR REPLACE VIEW vw_trazabilidad_user_addresses AS
SELECT a.*,
       l.event_id,
       l.operation      AS log_operation,
       l.occurred_at    AS log_occurred_at,
       l.actor_id       AS log_actor_id,
       l.actor_role     AS log_actor_role,
       l.request_id     AS log_request_id,
       l.outcome        AS log_outcome
FROM tb_user_addresses AS a
LEFT JOIN tb_logs AS l
  ON l.table_name = 'tb_user_addresses'
 AND l.record_id = a.id::text;

CREATE OR REPLACE VIEW vw_trazabilidad_orders AS
SELECT o.*,
       l.event_id,
       l.operation      AS log_operation,
       l.occurred_at    AS log_occurred_at,
       l.actor_id       AS log_actor_id,
       l.actor_role     AS log_actor_role,
       l.request_id     AS log_request_id,
       l.outcome        AS log_outcome
FROM tb_orders AS o
LEFT JOIN tb_logs AS l
  ON l.table_name = 'tb_orders'
 AND l.record_id = o.id::text;

CREATE OR REPLACE VIEW vw_trazabilidad_carts AS
SELECT c.*,
       l.event_id,
       l.operation      AS log_operation,
       l.occurred_at    AS log_occurred_at,
       l.actor_id       AS log_actor_id,
       l.actor_role     AS log_actor_role,
       l.request_id     AS log_request_id,
       l.outcome        AS log_outcome
FROM tb_carts AS c
LEFT JOIN tb_logs AS l
  ON l.table_name = 'tb_carts'
 AND l.record_id = c.id::text;

CREATE OR REPLACE VIEW vw_trazabilidad_products_categories AS
SELECT pc.*,
       l.event_id,
       l.operation      AS log_operation,
       l.occurred_at    AS log_occurred_at,
       l.actor_id       AS log_actor_id,
       l.actor_role     AS log_actor_role,
       l.request_id     AS log_request_id,
       l.outcome        AS log_outcome
FROM tbd_products_categories AS pc
LEFT JOIN tb_logs AS l
  ON l.table_name = 'tbd_products_categories'
 AND l.record_id = concat_ws(':', pc.category_id, pc.product_id);

CREATE OR REPLACE VIEW vw_trazabilidad_products_users_providers AS
SELECT pp.*,
       l.event_id,
       l.operation      AS log_operation,
       l.occurred_at    AS log_occurred_at,
       l.actor_id       AS log_actor_id,
       l.actor_role     AS log_actor_role,
       l.request_id     AS log_request_id,
       l.outcome        AS log_outcome
FROM tbd_products_users_providers AS pp
LEFT JOIN tb_logs AS l
  ON l.table_name = 'tbd_products_users_providers'
 AND l.record_id = concat_ws(':', pp.user_id, pp.product_id);

CREATE OR REPLACE VIEW vw_trazabilidad_users_wishlist_products AS
SELECT w.*,
       l.event_id,
       l.operation      AS log_operation,
       l.occurred_at    AS log_occurred_at,
       l.actor_id       AS log_actor_id,
       l.actor_role     AS log_actor_role,
       l.request_id     AS log_request_id,
       l.outcome        AS log_outcome
FROM tbd_users_wishlist_products AS w
LEFT JOIN tb_logs AS l
  ON l.table_name = 'tbd_users_wishlist_products'
 AND l.record_id = concat_ws(':', w.user_id, w.product_id);

CREATE OR REPLACE VIEW vw_trazabilidad_cart_items AS
SELECT ci.*,
       l.event_id,
       l.operation      AS log_operation,
       l.occurred_at    AS log_occurred_at,
       l.actor_id       AS log_actor_id,
       l.actor_role     AS log_actor_role,
       l.request_id     AS log_request_id,
       l.outcome        AS log_outcome
FROM tbd_cart_items AS ci
LEFT JOIN tb_logs AS l
  ON l.table_name = 'tbd_cart_items'
 AND l.record_id = concat_ws(':', ci.cart_id, ci.provider_id, ci.product_id);

CREATE OR REPLACE VIEW vw_trazabilidad_order_items AS
SELECT oi.*,
       l.event_id,
       l.operation      AS log_operation,
       l.occurred_at    AS log_occurred_at,
       l.actor_id       AS log_actor_id,
       l.actor_role     AS log_actor_role,
       l.request_id     AS log_request_id,
       l.outcome        AS log_outcome
FROM tbd_order_items AS oi
LEFT JOIN tb_logs AS l
  ON l.table_name = 'tbd_order_items'
 AND l.record_id = oi.id::text;

CREATE OR REPLACE VIEW vw_trazabilidad_address_components AS
SELECT ac.*,
       l.event_id,
       l.operation      AS log_operation,
       l.occurred_at    AS log_occurred_at,
       l.actor_id       AS log_actor_id,
       l.actor_role     AS log_actor_role,
       l.request_id     AS log_request_id,
       l.outcome        AS log_outcome
FROM tbd_address_components AS ac
LEFT JOIN tb_logs AS l
  ON l.table_name = 'tbd_address_components'
 AND l.record_id = ac.id::text;

CREATE OR REPLACE VIEW vw_trazabilidad_shipments AS
SELECT s.*,
       l.event_id,
       l.operation      AS log_operation,
       l.occurred_at    AS log_occurred_at,
       l.actor_id       AS log_actor_id,
       l.actor_role     AS log_actor_role,
       l.request_id     AS log_request_id,
       l.outcome        AS log_outcome
FROM tb_shipments AS s
LEFT JOIN tb_logs AS l
  ON l.table_name = 'tb_shipments'
 AND l.record_id = s.id::text;

CREATE OR REPLACE VIEW vw_trazabilidad_order_cancellations AS
SELECT oc.*,
       l.event_id,
       l.operation      AS log_operation,
       l.occurred_at    AS log_occurred_at,
       l.actor_id       AS log_actor_id,
       l.actor_role     AS log_actor_role,
       l.request_id     AS log_request_id,
       l.outcome        AS log_outcome
FROM tb_order_cancellations AS oc
LEFT JOIN tb_logs AS l
  ON l.table_name = 'tb_order_cancellations'
 AND l.record_id = oc.id::text;

CREATE OR REPLACE VIEW vw_trazabilidad_cancellation_items AS
SELECT ci.*,
       l.event_id,
       l.operation      AS log_operation,
       l.occurred_at    AS log_occurred_at,
       l.actor_id       AS log_actor_id,
       l.actor_role     AS log_actor_role,
       l.request_id     AS log_request_id,
       l.outcome        AS log_outcome
FROM tbd_cancellation_items AS ci
LEFT JOIN tb_logs AS l
  ON l.table_name = 'tbd_cancellation_items'
 AND l.record_id = ci.id::text;

CREATE OR REPLACE VIEW vw_trazabilidad_returns AS
SELECT r.*,
       l.event_id,
       l.operation      AS log_operation,
       l.occurred_at    AS log_occurred_at,
       l.actor_id       AS log_actor_id,
       l.actor_role     AS log_actor_role,
       l.request_id     AS log_request_id,
       l.outcome        AS log_outcome
FROM tb_returns AS r
LEFT JOIN tb_logs AS l
  ON l.table_name = 'tb_returns'
 AND l.record_id = r.id::text;

CREATE OR REPLACE VIEW vw_trazabilidad_return_items AS
SELECT ri.*,
       l.event_id,
       l.operation      AS log_operation,
       l.occurred_at    AS log_occurred_at,
       l.actor_id       AS log_actor_id,
       l.actor_role     AS log_actor_role,
       l.request_id     AS log_request_id,
       l.outcome        AS log_outcome
FROM tbd_return_items AS ri
LEFT JOIN tb_logs AS l
  ON l.table_name = 'tbd_return_items'
 AND l.record_id = ri.id::text;

CREATE OR REPLACE VIEW vw_trazabilidad_payments AS
SELECT p.*,
       l.event_id,
       l.operation      AS log_operation,
       l.occurred_at    AS log_occurred_at,
       l.actor_id       AS log_actor_id,
       l.actor_role     AS log_actor_role,
       l.request_id     AS log_request_id,
       l.outcome        AS log_outcome
FROM tb_payments AS p
LEFT JOIN tb_logs AS l
  ON l.table_name = 'tb_payments'
 AND l.record_id = p.id::text;

CREATE OR REPLACE VIEW vw_trazabilidad_refunds AS
SELECT r.*,
       l.event_id,
       l.operation      AS log_operation,
       l.occurred_at    AS log_occurred_at,
       l.actor_id       AS log_actor_id,
       l.actor_role     AS log_actor_role,
       l.request_id     AS log_request_id,
       l.outcome        AS log_outcome
FROM tb_refunds AS r
LEFT JOIN tb_logs AS l
  ON l.table_name = 'tb_refunds'
 AND l.record_id = r.id::text;

CREATE OR REPLACE VIEW vw_trazabilidad_payment_transaction AS
SELECT pt.*,
       l.event_id,
       l.operation      AS log_operation,
       l.occurred_at    AS log_occurred_at,
       l.actor_id       AS log_actor_id,
       l.actor_role     AS log_actor_role,
       l.request_id     AS log_request_id,
       l.outcome        AS log_outcome
FROM tb_payment_transaction AS pt
LEFT JOIN tb_logs AS l
  ON l.table_name = 'tb_payment_transaction'
 AND l.record_id = pt.id::text;

CREATE OR REPLACE VIEW vw_trazabilidad_user_payment_methods AS
SELECT upm.*,
       l.event_id,
       l.operation      AS log_operation,
       l.occurred_at    AS log_occurred_at,
       l.actor_id       AS log_actor_id,
       l.actor_role     AS log_actor_role,
       l.request_id     AS log_request_id,
       l.outcome        AS log_outcome
FROM tbd_user_payment_methods AS upm
LEFT JOIN tb_logs AS l
  ON l.table_name = 'tbd_user_payment_methods'
 AND l.record_id = upm.id::text;

-- ---------------------------------------------------------------------------
-- An?lisis demogr?fico de usuarios
-- ---------------------------------------------------------------------------
CREATE OR REPLACE VIEW vw_analisis_usuarios_demografico AS
SELECT u.id                                AS user_id,
       u.nickname,
       u.email,
       u.creation_date                     AS fecha_registro,
       u.last_login                        AS ultimo_acceso,
       u.status                            AS estado_cuenta,
       p.person_id,
       NULLIF(concat_ws(' ', p.given_names, p.family_names), '') AS nombre_completo,
       p.birth_date                        AS fecha_nacimiento,
       CASE WHEN p.birth_date IS NULL THEN NULL
            ELSE extract(year FROM age(p.birth_date))::integer END AS edad,
       p.gender_id                         AS genero,
       p.country_code                      AS codigo_pais,
       CASE upper(p.country_code)
         WHEN 'MX' THEN 'M?xico'
         WHEN 'US' THEN 'Estados Unidos'
         WHEN 'CA' THEN 'Canad?'
         WHEN 'ES' THEN 'Espa?a'
         ELSE p.country_code
       END                                 AS pais,
       p.status                            AS estado_perfil_personal
FROM tb_users u
LEFT JOIN tb_people p ON p.user_id = u.id;

-- ---------------------------------------------------------------------------
-- Totales de productos por categor?a (incluye jerarqu?a superior)
-- ---------------------------------------------------------------------------
CREATE OR REPLACE VIEW vw_total_products_by_category AS
SELECT c.id                    AS category_id,
       c.name                  AS category_name,
       c.sup_id_category,
       parent.name             AS parent_category_name,
       count(DISTINCT p.id)    AS total_products,
       count(DISTINCT p.id) FILTER (WHERE p.status) AS active_products,
       COALESCE(sum(p.current_stock), 0) AS total_stock,
       COALESCE(round(avg(p.current_price), 2), 0) AS average_price
FROM tbc_categories c
LEFT JOIN tbc_categories parent ON parent.id = c.sup_id_category
LEFT JOIN tbd_products_categories pc ON pc.category_id = c.id AND pc.status
LEFT JOIN tb_products p ON p.id = pc.product_id
GROUP BY c.id, c.name, c.sup_id_category, parent.name;

-- ---------------------------------------------------------------------------
-- Vistas de pr?ctica reconstruidas con la misma forma del respaldo
-- ---------------------------------------------------------------------------
CREATE OR REPLACE VIEW vw_practica04_caso_1 AS
SELECT 'Caso 1 ? identidades por rol'::text AS caso,
       'Fase C ? autenticaci?n y roles'::text AS fase,
       u.role::text AS rol,
       string_agg(u.email, ', ' ORDER BY u.email) AS usuario_ejecutor,
       'PostgreSQL ? ecommerce_u3'::text AS conexion_bd
FROM tb_users u
GROUP BY u.role;

CREATE OR REPLACE VIEW vw_practica04_caso_2 AS
SELECT 'Caso 2 ? perfil demogr?fico'::text AS caso,
       'Fase C ? identidad'::text AS fase,
       u.role::text AS rol,
       string_agg(u.email, ', ' ORDER BY u.email) AS usuario_ejecutor,
       'PostgreSQL ? tb_people'::text AS conexion_bd
FROM tb_users u
JOIN tb_people p ON p.user_id = u.id
GROUP BY u.role;

CREATE OR REPLACE VIEW vw_practica04_caso_3 AS
SELECT 'Caso 3 ? cat?logo por categor?a'::text AS caso,
       'Fase D ? cat?logo'::text AS fase,
       c.name AS rol,
       count(DISTINCT pc.product_id)::text AS usuario_ejecutor,
       'PostgreSQL ? tb_products'::text AS conexion_bd
FROM tbc_categories c
LEFT JOIN tbd_products_categories pc ON pc.category_id = c.id
GROUP BY c.name;

CREATE OR REPLACE VIEW vw_practica04_caso_4 AS
SELECT 'Caso 4 ? pedidos por estado'::text AS caso,
       'Fase D ? pedidos'::text AS fase,
       o.status_string::text AS rol,
       count(*)::text AS usuario_ejecutor,
       'PostgreSQL ? tb_orders'::text AS conexion_bd
FROM tb_orders o
GROUP BY o.status_string;

CREATE OR REPLACE VIEW vw_practica04_caso_5 AS
SELECT 'Caso 5 ? auditor?a por operaci?n'::text AS caso,
       'Fase G ? trazabilidad'::text AS fase,
       COALESCE(l.actor_role, 'not_registered') AS rol,
       count(*)::text AS usuario_ejecutor,
       'PostgreSQL ? tb_logs'::text AS conexion_bd
FROM tb_logs l
GROUP BY COALESCE(l.actor_role, 'not_registered');

COMMENT ON VIEW vw_trazabilidad_orders IS
  'Pedidos con sus eventos de auditor?a; log_operation distingue CREATE/UPDATE/DELETE.';
