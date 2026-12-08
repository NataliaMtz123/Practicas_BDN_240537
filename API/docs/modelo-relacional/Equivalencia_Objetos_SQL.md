# Matriz de Equivalencia de Objetos SQL (MySQL 8 → PostgreSQL 16)


**Integrantes del equipo (7A-IDGDS):** Yazmin Ariana Esquivel Márquez (240235), Cristopher Joseph Escamilla Vargas (240687), Jorge Olaf García Quiroga (240508), Uriel Leonardo González Hernández (240463), Ingrid Natalia Martínez Carrasco (240537), Yhostin Manuel Ramírez González (240071).

> **Fase B / Fase G.** Documenta la equivalencia exacta entre los **72 triggers**, **31 vistas** y **3 procedimientos** de `Backups/Base_Final.sql` y su implementación en `sql/migrations/`.

---

## 1. Triggers: consolidación de 72 triggers MySQL → 49 triggers PostgreSQL

En `Base_Final.sql`, MySQL definía **72 triggers** (`AFTER INSERT`, `AFTER UPDATE`, `AFTER DELETE` sobre las 24 tablas de negocio distintas de `tb_logs`: 21 tablas con patrón `trg_after_{insert,update,delete}_<table>` + 3 triggers `trg_personal_data_after_{insert,update,delete}` sobre `tb_people`).

En PostgreSQL 16 se consolidaron en una función genérica (`u3_fn_audit()`) + función de timestamp (`u3_fn_touch_last_update()`) + 4 triggers específicos de negocio:

| Objeto original MySQL | Tipo | Función original | Adaptación PostgreSQL | Archivo | Prueba de equivalencia | Resultado |
|---|---|---|---|---|---|---|
| `trg_after_{insert,update,delete}_*` (69 triggers en 23 tablas) | Trigger | Auditar cada INSERT/UPDATE/DELETE en `tb_logs` | 23 triggers `trg_u3_audit_<table>` (`AFTER INSERT OR UPDATE OR DELETE`) → `u3_fn_audit()` con `request_id`, `actor_id`, `actor_role`, `before_state`/`after_state` redactados | `003_functions.sql`, `004_triggers.sql` | `05_sql_artifacts.test.js` + `009_validation.sql` | Verificado estáticamente (motor PG pendiente) |
| `trg_personal_data_after_{insert,update,delete}` (3 triggers en `tb_people`) | Trigger | Auditar cambios de datos personales | `trg_u3_audit_tb_people` → `u3_fn_audit()` con redacción recursiva (`u3_fn_redact`) | `003_functions.sql`, `004_triggers.sql` | `05_sql_artifacts.test.js` | Verificado estáticamente |
| `ON UPDATE CURRENT_TIMESTAMP` (21 tablas MySQL) | Atributo DDL | Actualizar `last_update` automáticamente | 21 triggers `trg_u3_touch_<table>` (`BEFORE UPDATE`) → `u3_fn_touch_last_update()` | `003_functions.sql`, `004_triggers.sql` | `05_sql_artifacts.test.js` | Verificado estáticamente |
| FK no única de `tbd_cart_items` en MySQL | Restricción | Validar que el proveedor ofrece el producto | `trg_u3_cart_provider` (`BEFORE INSERT OR UPDATE`) → `u3_fn_validate_cart_provider()` | `003_functions.sql`, `004_triggers.sql` | `05_sql_artifacts.test.js` | Verificado estáticamente |
| Regla de estado de pedidos | Negocio | Impedir transiciones inválidas en `tb_orders.status_string` | `trg_u3_order_status` (`BEFORE UPDATE OF status_string`) → `u3_fn_guard_order_status()` | `003_functions.sql`, `004_triggers.sql` | `05_sql_artifacts.test.js` | Verificado estáticamente |
| Consistencia de totales en `tb_orders` | Negocio | Recalcular `total_products`, `subtotal` y `total_cost` | `trg_u3_order_totals` (`AFTER INSERT OR UPDATE OR DELETE` en `tbd_order_items`) → `u3_fn_recalc_order_totals()` | `003_functions.sql`, `004_triggers.sql` | `05_sql_artifacts.test.js` + `009_validation.sql` | Verificado estáticamente |
| Control outbox U3 | Técnico | Actualizar `updated_at` en `tb_u3_hybrid_operations` | `trg_u3_hybrid_touch` (`BEFORE UPDATE`) → `u3_fn_hybrid_touch()` | `003_functions.sql`, `004_triggers.sql` | `05_sql_artifacts.test.js` | Verificado estáticamente |

> **Verificación de `COMMENT ON FUNCTION` en `003_functions.sql`:** se comprobó que existen exactamente 3 sentencias `COMMENT ON FUNCTION` distintas (`u3_fn_redact(jsonb)`, `u3_fn_audit()`, `u3_sp_upgrade_legacy_password(integer, text, text)`), sin duplicados.

---

## 2. Vistas SQL: 31 vistas funcionales en `005_views.sql`

En `Base_Final.sql`, `mysqldump` solo conservó las estructuras de vista temporales (`SELECT 1 AS ...`). En PostgreSQL 16 (`005_views.sql`) se reconstruyeron **las 31 vistas reales y consultables**:

| Grupo | Cantidad | Vistas incluidas | Lógica implementada | Archivo | Prueba / Resultado |
|---|---:|---|---|---|---|
| Trazabilidad por tabla | 24 | `vw_trazabilidad_usuarios`, `vw_trazabilidad_people`, `vw_trazabilidad_categorias`, `vw_trazabilidad_productos`, `vw_trazabilidad_payment_methods_types`, `vw_trazabilidad_payment_methods`, `vw_trazabilidad_user_addresses`, `vw_trazabilidad_orders`, `vw_trazabilidad_carts`, `vw_trazabilidad_products_categories`, `vw_trazabilidad_products_users_providers`, `vw_trazabilidad_users_wishlist_products`, `vw_trazabilidad_cart_items`, `vw_trazabilidad_order_items`, `vw_trazabilidad_address_components`, `vw_trazabilidad_shipments`, `vw_trazabilidad_order_cancellations`, `vw_trazabilidad_cancellation_items`, `vw_trazabilidad_returns`, `vw_trazabilidad_return_items`, `vw_trazabilidad_payments`, `vw_trazabilidad_refunds`, `vw_trazabilidad_payment_transaction`, `vw_trazabilidad_user_payment_methods` | `LEFT JOIN tb_logs` por `table_name` y `record_id` (incluyendo claves compuestas con `concat_ws(':')` en tablas puente). | `005_views.sql` | `05_sql_artifacts.test.js` (31/31 detectadas); ejecución PG pendiente |
| Demografía de usuarios | 1 | `vw_analisis_usuarios_demografico` | `tb_users` + `tb_people` con cálculo de edad (`age(birth_date)`) y descripción de país. | `005_views.sql` | `05_sql_artifacts.test.js` |
| Catálogo por categoría | 1 | `vw_total_products_by_category` | `tbc_categories` (con padre) + `tbd_products_categories` + `tb_products`: conteos, stock y precio promedio. | `005_views.sql` | `05_sql_artifacts.test.js` |
| Continuidad Práctica 04 | 5 | `vw_practica04_caso_1` .. `vw_practica04_caso_5` | Resumen por caso (roles, perfiles, categorías, pedidos por estado, auditoría por rol) con columnas compatibles con el respaldo. | `005_views.sql` | `05_sql_artifacts.test.js` |

---

## 3. Procedimientos almacenados y funciones PostgreSQL

### Procedimientos (`006_procedures.sql`: 3 originales + 1 auxiliar U3)

| Objeto | Origen | Propósito | Adaptación PostgreSQL | Archivo | Prueba / Resultado |
|---|---|---|---|---|---|
| `sp_registrar_usuario` | MySQL | Alta transaccional en `tb_users` y `tb_people` | `CREATE OR REPLACE PROCEDURE` con `u3_business_role`, validación de hash seguro (>=20 chars, sin MD5) y `INOUT p_user_id`. | `006_procedures.sql` | `05_sql_artifacts.test.js` (sin `COMMIT`/`ROLLBACK` internos) |
| `sp_soft_delete_user` | MySQL | Baja lógica de usuario | `status = false`, incrementa `token_version` para revocar JWT activos y devuelve `OUT p_affected`. | `006_procedures.sql` | `05_sql_artifacts.test.js` |
| `sp_insertar_usuarios_masivo` | MySQL | Carga masiva de usuarios sintéticos | Lote `generate_series(1, p_cantidad)` (1..5000), bloquea roles administrativos, usa `crypt(..., gen_salt('bf', 10))`. | `006_procedures.sql` | `05_sql_artifacts.test.js` |
| `sp_reset_identities` | Nuevo U3 | Sincronizar secuencias tras restaurar IDs explícitos | Recorre `information_schema.columns` (`is_identity = 'YES'`) y ajusta `setval`. | `006_procedures.sql` | `05_sql_artifacts.test.js` |

### Funciones (`003_functions.sql`: 12 funciones PostgreSQL)

1. `u3_fn_current_actor()` — lee `app.actor_id`.
2. `u3_fn_current_role()` — lee `app.actor_role` (defecto `not_registered`).
3. `u3_fn_current_request()` — lee `app.request_id`.
4. `u3_fn_redact(jsonb)` — redacción recursiva de secretos en `before_state` / `after_state`.
5. `u3_fn_record_key(text, jsonb, jsonb)` — clave lógica para tablas simples y puente.
6. `u3_fn_audit()` — función de trigger de auditoría (`SECURITY DEFINER`, omite `tb_logs` y tablas `tb_u3_*`).
7. `u3_fn_touch_last_update()` — actualiza `last_update := now()`.
8. `u3_fn_validate_cart_provider()` — integridad `(provider_id, product_id)` en `tbd_cart_items`.
9. `u3_fn_recalc_order_totals()` — recalcula totales de `tb_orders` desde `tbd_order_items`.
10. `u3_fn_guard_order_status()` — máquina de estados de `tb_orders.status_string`.
11. `u3_fn_hybrid_touch()` — actualiza `updated_at` en `tb_u3_hybrid_operations`.
12. `u3_sp_upgrade_legacy_password(integer, text, text)` — migración idempotente MD5 → bcrypt (`token_version + 1`).
