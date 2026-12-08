# Matriz de referencias SQL ? NoSQL

| Colecci?n | Campo Mongo | Entidad SQL | Regla de integridad | Dónde se valida |
|---|---|---|---|---|
| `col_users_adress` | `user_id` | `tb_users.id` | Usuario debe existir y estar activo para operaciones propias | `api/src/services/addresses.service.js`, `api/src/repositories/*` |
| `col_products_reviews` | `user_id` | `tb_users.id` | Autor debe existir | `reviews.service.js` / validadores |
| `col_products_reviews` | `product_id` | `tb_products.id` | Producto debe existir | `reviews.service.js` |
| `col_products_reviews` | `seller_user_id` (si aplica) | `tb_users.id` / proveedor | Vendedor relacionado válido | `reviews.service.js` / esquema |
| `col_shipment_tracking` | `order_id` | `tb_orders.id` | Pedido SQL debe existir; no cruzar con `seller_order_id` hist?rico | `tracking.service.js`, GraphQL `schema.js` |
| `col_shipment_tracking` | `seller_user_id` | `tb_users.id` / seller | Vendedor asociado al pedido/operación | `tracking.service.js` |
| `col_logs` | `actor_id` | `tb_users.id` (l?gico) | Actor autenticado o sistema; no secretos | `audit.service.js`, GraphQL `audit.js` |
| `col_logs` | `request_id` | `tb_logs.request_id` (correlación) | Mismo ID de solicitud en SQL/NoSQL | middleware/request-id + auditoría |
| `tb_u3_hybrid_operations` | `mongo_document_id` | `_id` Mongo l?gico | Outbox/reconciliación idempotente | `hybrid.repository.js`, `orders.service.js` |

## Diferencias críticas controladas
- `seller_order_id` (hist?rico U2) **no** equivale a `order_id` (U3 `tb_orders`). GraphQL/REST usan `order_id` para U3.
- `order_status` (TitleCase) y `status` (min?sculas) tienen dominios distintos en tracking.
- No se eliminan colecciones/vistas U2; se usa `collMod`/scripts compatibles.
