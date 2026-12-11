# Cobertura de las tablas SQL

Fuente: fase D, pp. 6–7 de la guía; [DDL convertido](../../Backups/Base_Final_PostgreSQL.schema.sql), servicios de `api/src/services/` y rutas de `api/src/routes/`. Los conteos son la carga histórica de origen; excluyen registros de demostración, jobs y auditoría añadidos posteriormente. `tb_logs` es de solo lectura desde REST; la escritura es automática y privada.

| # | Tabla y conteo histórico | Endpoint/servicio | Operaciones API aplicables | Rol y regla principal | Caso/evidencia específica |
|---:|---|---|---|---|---|
| 1 | `tb_users` — 10,233 | `/auth/*`, `/users`, `/users/{id}/profile`; `users.service` | C autenticado/admin; R propio/lista admin; U propio/admin; D baja lógica admin | Usuario controla su perfil; admin/superadmin administran, con límites de jerarquía | SQL-01–05; AU-05; identidad temporal y baja en evidencia de simulación |
| 2 | `tb_people` — 10,226 | `/auth/register`, `/users`; `users.service` | C con registro; R/U integrado al perfil; sin D directo | Misma autorización que identidad asociada; nunca recurso independiente | SQL-01/04 |
| 3 | `tbc_categories` — 100 | `/categories`, `/products`; `categories.service` | R público; C/U/D lógico admin/superadmin | Catálogo público, mutaciones administrativas | Suite HTTP/OpenAPI; evidencia específica de Swagger pendiente |
| 4 | `tbc_payment_methods_types` — 5 | `/resources/payment-method-types` vía `/resources/{resource}` | R catálogo; sin CRUD público | Solo consulta de catálogo | Contrato OpenAPI; persistencia en VPS no demostrada por caso dedicado |
| 5 | `tb_payment_methods` — 5 | `/resources/payment-methods` | R catálogo; sin CRUD público | No exponer referencias de proveedor ni secretos | Contrato OpenAPI; caso dedicado pendiente |
| 6 | `tb_products` — 15,046 | `/products`, `/products/{id}`, `/products/{id}/detail`; `products.service` | R público; C/U/D lógico seller/admin/superadmin | Seller opera únicamente sus productos; control de stock/precio | SQL-06–10, AU-06 |
| 7 | `tbd_products_categories` — 35,695 | `/products`, `/categories`; `products.service` | C/U por operación de producto; R integrado; sin CRUD independiente | FK y validación de categorías en la operación padre | SQL-06/09; conteo de importación |
| 8 | `tbd_products_users_providers` — 100 | `/products`; servicio de producto/proveedor | C/U asociado al vendedor; R integrado; sin D independiente | Vínculo vendedor-producto comprobado por propiedad | SQL-06/08; simulación masiva verificó 300 vínculos nuevos |
| 9 | `tbd_users_wishlist_products` — 5 | `/wishlist`; `wishlist.service` | R propio; C y D por producto; no U | Comprador/common dueño de la wishlist | Cobertura de servicio; prueba runtime individual pendiente |
| 10 | `tb_user_addresses` — 6 | `/users/{id}/addresses`; `addresses.service` | C/R/U/D lógico propio o admin | Propiedad de usuario; coordenadas y campos validados | Conteos históricos; caso SQL dedicado pendiente |
| 11 | `tbd_address_components` — 47 | `/users/{id}/addresses`; `addresses.service` | C/R/U/D integrado con domicilio padre | Sin modificación directa que deje domicilio inconsistente | Caso SQL dedicado pendiente |
| 12 | `tb_orders` — 6 | `/orders`, `/orders/{id}`, `/orders/{id}/detail`, checkout; `orders.service` | C por checkout/operación de negocio; R propio/relacionado/admin; U estado permitido; no D físico | Buyer/common crea para sí; seller accede a partidas propias; soporte/admin según reglas | INT-01–05; pedidos simulados comprobados por importe y partidas |
| 13 | `tb_carts` — 5 | `/carts/{userId}`; `carts.service` | C implícito; R propio; checkout/transición; no D libre | Propiedad del usuario autenticado | Servicio y pruebas de validación; runtime dedicado pendiente |
| 14 | `tbd_cart_items` — 22 | `/carts/{userId}/items` | C/U/D por producto; R integrado; checkout | Propietario del carrito; cantidad/stock e idempotencia | Suite de validadores/HTTP; runtime dedicado pendiente |
| 15 | `tbd_order_items` — 22 | `/orders/{id}/items`, checkout y simulación | C solo al crear pedido; R integrado; no U/D independiente | Transacción de pedido, FK, precio/cantidad/subtotal calculado | SQL histórico validado; 150 pedidos nuevos con 291 partidas y 0 incoherentes |
| 16 | `tb_shipments` — 5 | `/orders/{id}/shipments`, `/shipments`; servicios orders/shipments | C por operación; R vinculado; U estado permitido; no D libre | Buyer/seller/soporte/admin según pedido | Caso de envíos dedicado pendiente; referencias de simulación verificadas |
| 17 | `tb_order_cancellations` — 2 | `/cancellations`; `cancellations.service` | C solicitud; R; U estado admin/superadmin/support; no D | Actor dueño solicita; operaciones autorizadas actualizan | Caso de cancelaciones dedicado pendiente |
| 18 | `tbd_cancellation_items` — 2 | `/cancellations` (detalle del padre) | C transaccional; R integrado; sin U/D directo | Partidas deben pertenecer al pedido; FK verificada | Importación/FK; caso dedicado pendiente |
| 19 | `tb_returns` — 1 | `/returns`; `returns.service` | C solicitud; R; U estado admin/superadmin/support/seller según pedido; no D | Propiedad y estado de pedido | Caso de devoluciones dedicado pendiente |
| 20 | `tbd_return_items` — 1 | `/returns` (detalle del padre) | C transaccional; R integrado; sin U/D directo | Partidas pertenecen al pedido y su devolución | Importación/FK; caso dedicado pendiente |
| 21 | `tb_payments` — 10 | `/payments`; `payments.service` | C de negocio; R propio/operativo; U estado admin/superadmin/support; sin D libre | No exponer datos financieros sensibles | Caso de pago dedicado pendiente |
| 22 | `tb_refunds` — 1 | `/refunds`; `refunds.service` | C y cambio de estado en flujo autorizado; R operativo; sin D libre | Admin/superadmin/support; relación con pago/devolución | Caso de reembolso dedicado pendiente |
| 23 | `tb_payment_transaction` — 11 | `/payments` vía `payments.service` | C automático al procesar; R integrado; sin U/D público | Registro financiero inmutable para REST | Caso de transacción dedicado pendiente |
| 24 | `tbd_user_payment_methods` — 5 | `/resources/users/{userId}/payment-methods` | C/R/D lógico propio/admin; no U genérico | Propiedad; referencias de proveedor ocultas | Caso dedicado pendiente |
| 25 | `tb_logs` — 159,886 | `/logs`, `/logs/sql`, `/logs/requests/{requestId}`, `/logs/statistics`; `logs.service` | R filtrado/paginado únicamente; INSERT interno; nunca U/D REST | superadmin/admin/support lectura; no público, no cuerpos/secretos | LOG-01–06 previos; nueva correlación de simulación SQL y Mongo en [`auditoría`](../evidencias/validacion-u3/auditoria-correlacion-simulacion-20261209.json) |

## Operaciones comerciales explícitas añadidas en la rama

La implementación local ahora expone rutas de negocio para las relaciones que antes se consultaban principalmente con recursos declarativos. La cobertura de contrato y autorización está probada; la persistencia de cada caso requiere runtime/autenticación válida y no se presenta como demostrada por las pruebas unitarias.

| Tablas | Operaciones reales | Regla | Verificación local | Runtime VPS |
|---|---|---|---|---|
| `tb_people` | Alta junto con registro; consulta/actualización dentro de `/users/{id}/profile`; lectura administrativa mediante `/resources/people` | La persona no se separa de su identidad ni se expone como CRUD público independiente | Servicios, ruta genérica de whitelist y suite de regresión | Pendiente de caso dedicado |
| `tbc_payment_methods_types`, `tb_payment_methods` | `GET/POST /api/v1/payment-method-types`, `GET/PATCH/DELETE /api/v1/payment-method-types/{id}`; equivalentes en `/payment-methods` | GET público; escritura admin/superadmin; baja lógica | Schemas Zod, contratos y denegación anónima probados | Pendiente de persistencia desde Swagger |
| `tbd_products_categories` | `GET /products/{id}/categories`; `PUT/DELETE /products/{id}/categories/{categoryId}`; también se asigna por `POST/PATCH /products` con `category_ids` | Vendedor propietario o admin/superadmin; FK validada; baja lógica conserva historial | Servicio idempotente, contrato y autorización anónima probados | Pendiente de ejecución autenticada |
| `tbd_products_users_providers` | `GET/POST /products/{id}/providers`; `PATCH/DELETE /products/{id}/providers/{providerId}` | GET público solo devuelve asociaciones activas; escritura admin/superadmin; proveedor debe ser seller activo; no se desactiva el único Owner | Validadores, servicio, contrato y denegación anónima probados | Pendiente de persistencia autenticada |
| `tbd_address_components` | Creación, consulta, actualización y baja integradas con `/users/{id}/addresses` | Transacción y validación por domicilio padre; sin CRUD que deje componentes huérfanos | Servicio compuesto existente | Pendiente de caso dedicado |
| `tbd_cancellation_items`, `tbd_return_items` | Creación/lectura dentro de las solicitudes `/cancellations` y `/returns` | Partidas deben pertenecer al pedido; sin edición directa de líneas históricas | Servicios de negocio existentes y constraints SQL | Pendiente de casos dedicados |
| `tb_payment_transaction` | `GET /api/v1/payments/{id}/transactions`; registro generado por operación de pago | Acceso hereda propiedad del pago; solo lectura, datos sensibles excluidos | Servicio, OpenAPI y protección anónima probados | Pendiente de consulta con identidad autorizada |
| `tbd_user_payment_methods` | `GET/POST /api/v1/resources/users/{userId}/payment-methods`, `PATCH/DELETE .../{id}` | Propietario o administración; PATCH solo etiqueta/default; referencias del proveedor no se actualizan ni exponen | Schema estricto, transacción para cambiar default, contrato y 401 probados | Pendiente de persistencia autenticada |
| `tb_payments` | `GET /api/v1/orders/{id}/payments` además de `/payments` | Propiedad y visibilidad se delegan al servicio de pagos existente | Servicio, ruta, OpenAPI y 401 probados | Pendiente de consulta autenticada |

## Tablas técnicas U3 (no forman parte de las 25 originales)

| Tabla | Endpoint/proceso | Operación y control |
|---|---|---|
| `tb_u3_schema_migrations` | `scripts/migracion/run_migrations.js` | Lectura/escritura solo por migrador autorizado; las cuentas API no pueden alterar el historial. |
| `tb_u3_hybrid_operations` | `/hybrid/operations`, pedidos y reconciliación | El API persiste estados de coordinación; acceso acotado al actor/operaciones. |
| `tb_u3_simulation_jobs` | `/simulation/*`, `/simulation/jobs*` | Crear solo `superadmin`; consulta operativa para superadmin/admin/support. |

## Alcance de verificación

La cobertura de rutas y reglas se identifica en el código. Los diez casos SQL oficiales se centran principalmente en identidad y producto; no prueban individualmente cada tabla secundaria. Los registros de esta matriz marcados como “caso dedicado pendiente” no se presentan como verificación de persistencia desde Swagger. La simulación masiva demuestra 150 pedidos/291 partidas coherentes y 300 vínculos de proveedor/categoría, pero no sustituye el ejercicio CRUD independiente de pagos, envíos, cancelaciones ni reembolsos.
