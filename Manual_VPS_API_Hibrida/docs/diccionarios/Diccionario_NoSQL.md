# Diccionario de datos MongoDB 7

Fuente: catálogo de la base `db_test_u3` consultado en el VPS.

Los documentos con `source` de la Unidad 3 admiten referencias SQL. Los datos de la Unidad 2 se preservan en sus colecciones y vistas administrativas.

## col_logs

Trazabilidad documental.
REST `/api/v1/logs/nosql`. GraphQL `Auditoría de resolutores`. Vistas `vw_logs_denied`.
Ejemplo ficticio de campos: `request_id = req-ejemplo, operation_status = denied`.

| Campo | Tipo BSON o regla | Requerido en su objeto | Validación | Referencia SQL |
|---|---|---|---|---|
| `_id` | string | Sí | {"minLength": 1} | — |
| `timestamp` | date | Sí | — | — |
| `source` | según catálogo de valores | Sí | {"enum": ["etl", "api", "graphql", "simulation", "isolated_test"]} | — |
| `operation` | según catálogo de valores | Sí | {"enum": ["Create", "Read", "Update", "Delete"]} | — |
| `authenticated_user` | string | Sí | {"minLength": 1} | — |
| `role` | string | Sí | {"minLength": 1} | — |
| `source_ip` | string, null | No | — | — |
| `collection` | string | Sí | {"minLength": 1} | — |
| `document_id` | string, null | No | — | — |
| `description` | string | Sí | {"minLength": 1} | — |
| `operation_status` | según catálogo de valores | Sí | {"enum": ["pending", "success", "denied", "error"]} | — |
| `previous_data` | object, null | No | — | — |
| `new_data` | object, null | No | — | — |
| `request_id` | string, null | No | — | tb_logs.request_id |
| `job_id` | string, null | No | — | — |
| `actor_id` | int, null | No | — | tb_users.id cuando corresponde |
| `actor_role` | string, null | No | — | — |
| `engine` | string, null | No | — | — |
| `resource` | string, null | No | — | — |
| `record_id` | string, null | No | — | — |
| `method` | string, null | No | — | — |
| `endpoint` | string, null | No | — | — |
| `outcome` | string, null | No | — | — |
| `http_status` | int, null | No | — | — |
| `duration_ms` | int, long, double, null | No | — | — |

**Índices activos**

- `_id_` · `{"_id": 1}` (único)
- `operation_status_1_timestamp_-1` · `{"operation_status": 1, "timestamp": -1}`
- `ix_request_id` · `{"request_id": 1}`
- `ix_collection_ts` · `{"collection": 1, "timestamp": -1}`
- `ix_role_ts` · `{"actor_role": 1, "timestamp": -1}`

## col_products_reviews

Reseñas y calificaciones.
REST `/api/v1/products/{id}/reviews`. GraphQL `reviewsByProduct, createReview`. Vistas `vw_public_reviews, vw_seller_reviews`.
Ejemplo ficticio de campos: `review_id = REV-EJEMPLO, rating = 5`.

| Campo | Tipo BSON o regla | Requerido en su objeto | Validación | Referencia SQL |
|---|---|---|---|---|
| `_id` | string | Sí | {"minLength": 1} | — |
| `demo` | bool | Sí | — | — |
| `creation_date` | date | Sí | — | — |
| `last_update` | date | Sí | — | — |
| `etl_hash` | string | No | {"pattern": "^[a-f0-9]{64}$"} | — |
| `source` | según catálogo de valores | No | {"enum": ["etl", "api", "graphql", "simulation", "isolated_test"]} | — |
| `review_id` | string | Sí | {"minLength": 1} | — |
| `user_id` | int | Sí | {"minimum": 1} | tb_users.id |
| `product_id` | int | Sí | {"minimum": 1} | tb_products.id |
| `product_sku` | string | Sí | {"minLength": 1} | tb_products.sku |
| `seller_user_id` | int, null | No | — | tb_users.id |
| `rating` | int | Sí | {"minimum": 1, "maximum": 5} | — |
| `comment` | string | Sí | {"maxLength": 1000} | — |
| `verified_purchase` | bool | Sí | — | — |
| `revision` | int | No | {"minimum": 1} | — |
| `status` | bool | Sí | — | — |

**Índices activos**

- `_id_` · `{"_id": 1}` (único)
- `user_id_1_product_id_1` · `{"user_id": 1, "product_id": 1}`
- `review_id_1` · `{"review_id": 1}` (único)
- `product_id_1_status_1` · `{"product_id": 1, "status": 1}`
- `ix_seller_status` · `{"seller_user_id": 1, "status": 1}`
- `ix_product_rating` · `{"product_id": 1, "rating": -1}`

## col_shipment_tracking

Seguimiento y eventos de envío.
REST `/api/v1/orders/{id}/tracking`. GraphQL `trackingByOrder, createShipmentTracking`. Vistas `vw_shipments_in_transit`.
Ejemplo ficticio de campos: `shipment_id = ENV-EJEMPLO, status = pending`.

| Campo | Tipo BSON o regla | Requerido en su objeto | Validación | Referencia SQL |
|---|---|---|---|---|
| `_id` | string | Sí | {"minLength": 1} | — |
| `demo` | bool | Sí | — | — |
| `creation_date` | date | Sí | — | — |
| `last_update` | date | Sí | — | — |
| `etl_hash` | string | No | {"pattern": "^[a-f0-9]{64}$"} | — |
| `source` | según catálogo de valores | No | {"enum": ["etl", "api", "graphql", "simulation", "isolated_test"]} | — |
| `shipment_id` | string | Sí | {"minLength": 1} | — |
| `order_id` | int | Escrituras U3 | {"minimum": 1} | tb_orders.id |
| `seller_order_id` | int | Histórico U2 | {"minimum": 1} | Identificador histórico de la Unidad 2 |
| `seller_user_id` | int, null | Sí | — | tbd_order_items.provider_id |
| `tracking_number` | string | Sí | {"minLength": 1} | — |
| `carrier` | string | Sí | {"minLength": 1} | — |
| `package_no` | int | No | {"minimum": 1} | — |
| `simulation_only` | bool | No | — | — |
| `order_status` | según catálogo de valores | Sí | {"enum": ["Pending", "Accepted", "Preparing", "Sent", "Delivered", "Canceled", "Returned"]} | — |
| `status` | según catálogo de valores | Sí | {"enum": ["pending", "preparing", "in_transit", "delivered", "canceled", "returned"]} | — |
| `estimated_delivery` | date, null | No | — | — |
| `events` | array | Sí | — | — |
| `events[].sequence_no` | int | Sí | {"minimum": 1} | — |
| `events[].occurred_at` | date | Sí | — | — |
| `events[].status` | según catálogo de valores | Sí | {"enum": ["pending", "preparing", "in_transit", "delivered", "canceled", "returned"]} | — |
| `events[].description` | string | No | {"maxLength": 300} | — |

**Índices activos**

- `_id_` · `{"_id": 1}` (único)
- `seller_user_id_1_status_1` · `{"seller_user_id": 1, "status": 1}`
- `status_1` · `{"status": 1}`
- `shipment_id_1` · `{"shipment_id": 1}` (único)
- `tracking_number_1` · `{"tracking_number": 1}` (único)
- `seller_order_id_1` · `{"seller_order_id": 1}`
- `ix_order_id` · `{"order_id": 1}`
- `ix_order_package` · `{"order_id": 1, "package_no": 1}`

## col_users_adress

Domicilios de perfil.
REST `/api/v1/users/{id}/nosql-addresses`. GraphQL `userAddresses, createAddress`. Vistas `vw_user_addresses`.
Ejemplo ficticio de campos: `address_id = ADR-EJEMPLO, postal_code = 73080`.

| Campo | Tipo BSON o regla | Requerido en su objeto | Validación | Referencia SQL |
|---|---|---|---|---|
| `_id` | string | Sí | {"minLength": 1} | — |
| `demo` | bool | Sí | — | — |
| `creation_date` | date | Sí | — | — |
| `last_update` | date | Sí | — | — |
| `etl_hash` | string | No | {"pattern": "^[a-f0-9]{64}$"} | — |
| `source` | según catálogo de valores | No | {"enum": ["etl", "api", "graphql", "simulation", "isolated_test"]} | — |
| `user_id` | int | Sí | {"minimum": 1} | tb_users.id |
| `address_id` | string | Sí | {"minLength": 1} | — |
| `street` | string | Sí | {"minLength": 1} | — |
| `exterior_number` | string | Sí | {"minLength": 1} | — |
| `interior_number` | string, null | No | — | — |
| `neighborhood` | string | Sí | {"minLength": 1} | — |
| `city` | string | Sí | {"minLength": 1} | — |
| `state` | string | Sí | {"minLength": 1} | — |
| `postal_code` | string | Sí | {"pattern": "^[0-9]{5}$"} | — |
| `country` | según catálogo de valores | Sí | {"enum": ["MX"]} | — |
| `status` | bool | Sí | — | — |

**Índices activos**

- `_id_` · `{"_id": 1}` (único)
- `address_id_1` · `{"address_id": 1}` (único)
- `user_id_1_status_1` · `{"user_id": 1, "status": 1}`
- `ix_user_created` · `{"user_id": 1, "creation_date": -1}`
