# Diccionario de Datos NoSQL (MongoDB 7)


**Integrantes del equipo (7A-IDGDS):** Yazmin Ariana Esquivel Márquez (240235), Cristopher Joseph Escamilla Vargas (240687), Jorge Olaf García Quiroga (240508), Uriel Leonardo González Hernández (240463), Ingrid Natalia Martínez Carrasco (240537), Yhostin Manuel Ramírez González (240071).

Detalle por colección/campo. Fuente: esquemas l?gicos U3 y scripts `mongodb/01_migrate_validators.js`, `02_indexes.js`, `03_views.js`.

## col_users_adress
| Ruta | Tipo | Requerido | Validación/Índice | Descripción | Referencia SQL |
|---|---|---:|---|---|---|
| `_id` | objectId | S? | PK Mongo | ID documento | - |
| `user_id` | int/long | S? | Índice por usuario | Propietario | `tb_users.id` |
| `recipient_name` | string | S? | no vac?o | Destinatario | - |
| `phone` | string | No | formato libre controlado | Contacto | - |
| `address_line1` | string | S? | no vac?o | L?nea principal | - |
| `address_line2` | string | No | opcional | Complemento | - |
| `city` | string | S? | no vac?o | Ciudad | - |
| `state` | string | S? | no vac?o | Estado | - |
| `postal_code` | string | S? | patr?n CP | Código postal | - |
| `country` | string | S? | ISO/valor controlado | Pa?s | - |
| `is_default` | bool | No | Índice parcial/l?gico | Predeterminada | - |
| `status` | bool | S? | Índice | Activa/baja lógica | - |
| `created_at` | date | S? | auditoría | Creación | - |
| `last_update` | date | S? | auditoría | Actualización | - |

## col_products_reviews
| Ruta | Tipo | Requerido | Validación/Índice | Descripción | Referencia SQL |
|---|---|---:|---|---|---|
| `_id` | objectId | S? | PK Mongo | ID documento | - |
| `product_id` | int/long | S? | Índice producto | Producto reseñado | `tb_products.id` |
| `product_sku` | string | No | informativo | SKU | `tb_products.sku` |
| `user_id` | int/long | S? | Índice autor | Autor | `tb_users.id` |
| `seller_user_id` | int/long | No | Índice l?gico | Vendedor | `tb_users.id` |
| `rating` | int | S? | min 1 max 5 | Calificación | - |
| `title` | string | No | longitud controlada | Título | - |
| `comment` | string | S? | no vac?o | Comentario | - |
| `verified_purchase` | bool | No | calculado por SQL | Compra verificada | `tb_orders/tbd_order_items` |
| `status` | bool/string | S? | filtro | Estado moderación/activo | - |
| `created_at` | date | S? | orden/Índice | Creación | - |
| `last_update` | date | S? | auditoría | Actualización | - |

## col_shipment_tracking
| Ruta | Tipo | Requerido | Validación/Índice | Descripción | Referencia SQL |
|---|---|---:|---|---|---|
| `_id` | objectId | S? | PK Mongo | ID tracking | - |
| `order_id` | int/long | S? | Índice único/l?gico por pedido | Pedido U3 | `tb_orders.id` |
| `seller_user_id` | int/long | No | Índice | Vendedor | `tb_users.id` |
| `order_status` | string | No | enum TitleCase | Estado del pedido | `tb_orders.status_string` |
| `status` | string | S? | enum min?sculas | Estado de envío | - |
| `carrier` | string | No | opcional | Paqueter?a | - |
| `tracking_number` | string | No | opcional | Guía | - |
| `events` | array | No | lista | Eventos | - |
| `events[].status` | string | S? | enum min?sculas | Estado evento | - |
| `events[].location` | string | No | texto | Ubicación | - |
| `events[].at` | date | S? | cronolog?a | Fecha evento | - |
| `events[].sequence_no` | int | No | orden | Secuencia | - |
| `created_at` | date | S? | auditoría | Creación | - |
| `last_update` | date | S? | auditoría | Actualización | - |

## col_logs
| Ruta | Tipo | Requerido | Validación/Índice | Descripción | Referencia SQL |
|---|---|---:|---|---|---|
| `_id` | objectId | S? | PK Mongo | ID log | - |
| `timestamp`/`created_at` | date | S? | Índice temporal | Fecha | - |
| `actor_id` | int/string/null | No | Índice | Actor | `tb_users.id` l?gico |
| `actor_role` | string | No | Índice | Rol | - |
| `action`/`event` | string | S? | Índice | Acción | - |
| `engine` | string | No | filtro | Origen | - |
| `resource`/`collection` | string | No | filtro | Recurso | - |
| `record_id`/`document_id` | string/int | No | filtro | ID afectado | - |
| `method` | string | No | filtro | M?todo HTTP | - |
| `endpoint` | string | No | filtro | Ruta | - |
| `outcome` | string | No | Índice/filtro | Resultado | - |
| `http_status` | int | No | filtro | Código HTTP | - |
| `request_id` | string | No | Índice de correlación | Correlación SQL/NoSQL | `tb_logs.request_id` |
| `message` | string | No | texto seguro | Mensaje | - |
| `metadata` | object | No | sin secretos | Contexto no sensible | - |
