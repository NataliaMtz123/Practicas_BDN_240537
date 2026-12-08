# Matriz de cobertura SQL

Cubre las 25 tablas originales de `Base_Final.sql` más 3 tablas técnicas U3 (separadas). Fuente: `sql/migrations/002_tables.sql` y manifiesto de conversión.

| # | Tabla | Tipo | Registros originales (manifiesto) | Endpoint(s)/servicio principal | Operaciones API | Estado |
|---:|---|---|---:|---|---|---|
| 1 | `tb_users` | Original Base_Final | 10233 | /api/v1/users, /api/v1/auth/*, /api/v1/users/{id}/profile, /simulation/users | CRUD/consulta según ruta y rol | Implementado localmente |
| 2 | `tb_people` | Original Base_Final | 10226 | /api/v1/users (datos persona), /auth/register | CRUD/consulta según ruta y rol | Implementado localmente |
| 3 | `tbc_categories` | Original Base_Final | 100 | /api/v1/categories, /products | CRUD/consulta según ruta y rol | Implementado localmente |
| 4 | `tb_products` | Original Base_Final | 15046 | /api/v1/products, /products/{id}/detail, /simulation/products | CRUD/consulta según ruta y rol | Implementado localmente |
| 5 | `tbc_payment_methods_types` | Original Base_Final | 5 | /api/v1/resources/payment-method-types | CRUD/consulta según ruta y rol | Implementado localmente |
| 6 | `tb_payment_methods` | Original Base_Final | 5 | /api/v1/resources/payment-methods | CRUD/consulta según ruta y rol | Implementado localmente |
| 7 | `tb_user_addresses` | Original Base_Final | 6 | /api/v1/users/{id}/addresses | CRUD/consulta según ruta y rol | Implementado localmente |
| 8 | `tb_orders` | Original Base_Final | 6 | /api/v1/orders, /orders/{id}/detail, /carts/{userId}/checkout, /simulation/orders | CRUD/consulta según ruta y rol | Implementado localmente |
| 9 | `tb_carts` | Original Base_Final | 5 | /api/v1/carts/{userId} | CRUD/consulta según ruta y rol | Implementado localmente |
| 10 | `tbd_products_categories` | Original Base_Final | 35695 | /api/v1/products, /categories | CRUD/consulta según ruta y rol | Implementado localmente |
| 11 | `tbd_products_users_providers` | Original Base_Final | 100 | /api/v1/products (seller/provider) | CRUD/consulta según ruta y rol | Implementado localmente |
| 12 | `tbd_users_wishlist_products` | Original Base_Final | 5 | /api/v1/wishlist | CRUD/consulta según ruta y rol | Implementado localmente |
| 13 | `tbd_cart_items` | Original Base_Final | 22 | /api/v1/carts/{userId}/items | CRUD/consulta según ruta y rol | Implementado localmente |
| 14 | `tbd_order_items` | Original Base_Final | 22 | /api/v1/orders, /orders/{id}/items, checkout | CRUD/consulta según ruta y rol | Implementado localmente |
| 15 | `tbd_address_components` | Original Base_Final | 47 | /api/v1/users/{id}/addresses (componentes) | CRUD/consulta según ruta y rol | Implementado localmente |
| 16 | `tb_shipments` | Original Base_Final | 5 | /api/v1/shipments, /orders/{id}/shipments | CRUD/consulta según ruta y rol | Implementado localmente |
| 17 | `tb_order_cancellations` | Original Base_Final | 2 | /api/v1/cancellations | CRUD/consulta según ruta y rol | Implementado localmente |
| 18 | `tbd_cancellation_items` | Original Base_Final | 2 | /api/v1/cancellations (items) | CRUD/consulta según ruta y rol | Implementado localmente |
| 19 | `tb_returns` | Original Base_Final | 1 | /api/v1/returns | CRUD/consulta según ruta y rol | Implementado localmente |
| 20 | `tbd_return_items` | Original Base_Final | 1 | /api/v1/returns (items) | CRUD/consulta según ruta y rol | Implementado localmente |
| 21 | `tb_payments` | Original Base_Final | 10 | /api/v1/payments | CRUD/consulta según ruta y rol | Implementado localmente |
| 22 | `tb_refunds` | Original Base_Final | 1 | /api/v1/refunds | CRUD/consulta según ruta y rol | Implementado localmente |
| 23 | `tb_payment_transaction` | Original Base_Final | 11 | /api/v1/payments (transacciones) | CRUD/consulta según ruta y rol | Implementado localmente |
| 24 | `tbd_user_payment_methods` | Original Base_Final | 5 | /api/v1/resources/users/{userId}/payment-methods | CRUD/consulta según ruta y rol | Implementado localmente |
| 25 | `tb_logs` | Original Base_Final | 159886 | /api/v1/logs, /logs/sql, /logs/statistics, auditoría automática | CRUD/consulta según ruta y rol | Implementado localmente |
| 26 | `tb_u3_schema_migrations` | Técnica U3 (no sustituye original) | 0 | scripts/migracion/run_migrations.js | CRUD/consulta según ruta y rol | Implementado localmente |
| 27 | `tb_u3_hybrid_operations` | Técnica U3 (no sustituye original) | 0 | /api/v1/hybrid/operations, /orders, /checkout, reconciliación | CRUD/consulta según ruta y rol | Implementado localmente |
| 28 | `tb_u3_simulation_jobs` | Técnica U3 (no sustituye original) | 0 | /api/v1/simulation/*, /simulation/jobs | CRUD/consulta según ruta y rol | Implementado localmente |

**Total original:** 231,447 registros. **Total tablas:** 25 originales + 3 técnicas = 28.
