# Schemas NoSQL (MongoDB 7 / db_test)


**Integrantes del equipo (7A-IDGDS):** Yazmin Ariana Esquivel Márquez (240235), Cristopher Joseph Escamilla Vargas (240687), Jorge Olaf García Quiroga (240508), Uriel Leonardo González Hernández (240463), Ingrid Natalia Martínez Carrasco (240537), Yhostin Manuel Ramírez González (240071).

Modelos l?gicos/validadores de las 4 colecciones conservadas de la Unidad 2. Fuente: `mongodb/01_migrate_validators.js`, `mongodb/02_indexes.js`, `mongodb/03_views.js`.

## Convenciones
- `_id`: ObjectId nativo MongoDB.
- Referencias SQL se guardan como IDs num?ricos (ej. `user_id`, `product_id`, `order_id`).
- Campos de control: `status` booleano (baja lógica), `created_at`, `last_update`.
- Auditoría en `col_logs` no almacena secretos.

## col_users_adress
**Propósito:** domicilios de usuario para perfil híbrido y envíos.
**Referencia SQL:** `user_id` → `tb_users.id`.

| Campo | Tipo BSON | Obligatorio | Descripción | Ejemplo sint?tico |
|---|---|---:|---|---|
| `_id` | ObjectId | S? | Identificador Mongo | `ObjectId("...")` |
| `user_id` | int/long | S? | ID usuario SQL | `1001` |
| `recipient_name` | string | S? | Nombre destinatario | `Usuario Demo` |
| `phone` | string | No | Tel?fono | `7640000000` |
| `address_line1` | string | S? | Calle y número | `Calle 1 #10` |
| `address_line2` | string | No | Complemento | `Col. Centro` |
| `city` | string | S? | Ciudad | `Xicotepec` |
| `state` | string | S? | Estado | `Puebla` |
| `postal_code` | string | S? | CP | `73080` |
| `country` | string | S? | Pa?s | `MX` |
| `is_default` | bool | No | Dirección predeterminada | `true` |
| `status` | bool | S? | Activa/baja lógica | `true` |
| `created_at` | date | S? | Creación | ISODate |
| `last_update` | date | S? | última actualización | ISODate |

**Índices:** por `user_id`, `status`, `is_default` (según script 02).  
**Validación:** JSON Schema via `collMod` (script 01) compatible con datos hist?ricos U2.

## col_products_reviews
**Propósito:** reseñas y calificaciones de productos.
**Referencias SQL:** `user_id` → `tb_users.id`, `product_id` → `tb_products.id`.

| Campo | Tipo BSON | Obligatorio | Descripción | Ejemplo |
|---|---|---:|---|---|
| `_id` | ObjectId | S? | Identificador | ObjectId |
| `product_id` | int/long | S? | Producto SQL | `101` |
| `product_sku` | string | No | SKU de referencia | `SKU-101` |
| `user_id` | int/long | S? | Autor SQL | `1002` |
| `seller_user_id` | int/long | No | Vendedor relacionado | `2001` |
| `rating` | int | S? | Calificación 1-5 | `5` |
| `title` | string | No | Título | `Buen producto` |
| `comment` | string | S? | Comentario | `Cumple lo esperado` |
| `verified_purchase` | bool | No | Compra verificada | `true` |
| `status` | bool/string | S? | Activa/moderada (según esquema vigente) | `true` |
| `created_at` | date | S? | Creación | ISODate |
| `last_update` | date | S? | Actualización | ISODate |

**Índices:** `product_id+status`, `user_id`, `created_at`.

## col_shipment_tracking
**Propósito:** seguimiento de envío por pedido.
**Referencias SQL:** `order_id` → `tb_orders.id` (U3); `seller_user_id` → vendedor SQL.

| Campo | Tipo BSON | Obligatorio | Descripción | Ejemplo |
|---|---|---:|---|---|
| `_id` | ObjectId | S? | Identificador | ObjectId |
| `order_id` | int/long | S? | Pedido SQL U3 | `5001` |
| `seller_user_id` | int/long | No | Vendedor | `2001` |
| `order_status` | string | No | Estado negocio (TitleCase: Pending/Accepted/...) | `Accepted` |
| `status` | string | S? | Estado tracking (min?sculas: pending/in_transit/...) | `in_transit` |
| `carrier` | string | No | Paqueter?a | `Estafeta` |
| `tracking_number` | string | No | Guía | `TRK123` |
| `events` | array<object> | No | Historial de eventos | `[{status,location,at,sequence_no}]` |
| `events[].status` | string | S? | Estado del evento | `in_transit` |
| `events[].location` | string | No | Ubicación | `Puebla` |
| `events[].at` | date | S? | Fecha evento | ISODate |
| `events[].sequence_no` | int | No | Orden | `1` |
| `created_at` | date | S? | Creación | ISODate |
| `last_update` | date | S? | Actualización | ISODate |

**Regla crítica:** no mezclar `seller_order_id` (U2) con `order_id` (U3).

## col_logs
**Propósito:** auditoría NoSQL/API/GraphQL.
**Referencia lógica:** `actor_id` ? `tb_users.id`, `request_id` ? `tb_logs.request_id`.

| Campo | Tipo BSON | Obligatorio | Descripción | Ejemplo |
|---|---|---:|---|---|
| `_id` | ObjectId | S? | Identificador | ObjectId |
| `timestamp`/`created_at` | date | S? | Fecha evento | ISODate |
| `actor_id` | int/string/null | No | Actor autenticado/sistema | `1` |
| `actor_role` | string | No | Rol | `admin` |
| `action`/`event` | string | S? | Operación | `CREATE` |
| `engine` | string | No | `api`/`graphql`/`mongodb` | `api` |
| `resource`/`collection` | string | No | Recurso afectado | `col_products_reviews` |
| `record_id`/`document_id` | string/int | No | ID afectado | `5001` |
| `method` | string | No | HTTP method | `POST` |
| `endpoint` | string | No | Ruta | `/api/v1/orders` |
| `outcome` | string | No | SUCCESS/ERROR/DENIED/PENDING | `SUCCESS` |
| `http_status` | int | No | Código HTTP | `201` |
| `request_id` | string | No | Correlación | `uuid` |
| `message` | string | No | Mensaje seguro | `Pedido creado` |
| `metadata` | object | No | Datos no sensibles | `{...}` |

**Restricción:** no guardar contraseñas, JWT, secretos ni payloads sensibles.

## Vistas MongoDB conservadas (U2)
- `vw_logs_denied`
- `vw_public_reviews`
- `vw_seller_reviews`
- `vw_shipments_in_transit`
- `vw_user_addresses`
