# Matriz de cobertura NoSQL

| Colecci?n/Vista | Tipo | Conservada U2 | Endpoint/servicio U3 | Operaciones | Estado |
|---|---|---:|---|---|---|
| `col_users_adress` | Colecci?n | S? | `/api/v1/users/{id}/addresses`, `/users/{id}/nosql-addresses`, `/users/{id}/profile`, `/simulation/addresses` | CRUD + lectura híbrida | Implementado localmente |
| `col_products_reviews` | Colecci?n | S? | `/api/v1/products/{id}/reviews`, `/products/{id}/detail`, `/simulation/reviews`, GraphQL | CRUD + agregados + GraphQL | Implementado localmente |
| `col_shipment_tracking` | Colecci?n | S? | `/api/v1/orders/{id}/tracking`, `/orders/{id}/detail`, `/simulation/shipment-tracking`, GraphQL | CRUD/eventos + h?brido | Implementado localmente |
| `col_logs` | Colecci?n | S? | `/api/v1/logs/nosql`, `/logs/requests/{requestId}`, middleware/auditoría GraphQL | Inserci?n automática + consulta filtrada | Implementado localmente |
| `vw_user_addresses` | Vista Mongo | S? | consultas Mongo/soporte | Lectura | Conservada (script 03_views.js) |
| `vw_public_reviews` | Vista Mongo | S? | consultas Mongo/GraphQL | Lectura | Conservada |
| `vw_seller_reviews` | Vista Mongo | S? | consultas Mongo/GraphQL | Lectura | Conservada |
| `vw_shipments_in_transit` | Vista Mongo | S? | consultas Mongo/soporte | Lectura | Conservada |
| `vw_logs_denied` | Vista Mongo | S? | consultas Mongo/auditoría | Lectura | Conservada |
