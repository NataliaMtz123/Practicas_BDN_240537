# Diccionario de datos — MongoDB `db_test`

**Proyecto:** Manual VPS — Bases de Datos NoSQL  
**Base de datos:** `db_test`  
**Motor:** MongoDB 7.0.48  
**Fecha de referencia:** 2 de diciembre de 2026

---

## 1. Convenciones y estado de la información

Este diccionario se elaboró a partir de:

- Los nombres de campos identificados durante la auditoría.
- Las proyecciones y tipos expuestos por la API GraphQL.
- Los índices verificados en las tres colecciones.
- Los conteos y resultados de las vistas verificadas.

### Advertencia sobre tipos y restricciones

Las definiciones completas de los validadores JSON Schema **no estaban disponibles** en los archivos fuente descargados. Por ello:

- La columna **Tipo BSON** indica el tipo observado o esperado; cuando no pudo confirmarse se marca como **Pendiente de confirmar**.
- La columna **Obligatorio** se marca como **Pendiente de confirmar** salvo para `_id`, que MongoDB genera y exige por convención.
- Las descripciones son interpretativas a partir del nombre del campo y deben confirmarse contra los validadores y los datos de producción.
- Los **valores permitidos** no se inventan: solo se documentan los observados o se indica que están pendientes.
- Las **relaciones** son referencias lógicas; las referencias a MySQL y a la extensión PostgreSQL no pudieron verificarse por falta de acceso autorizado.

> Los ejemplos son ficticios y no corresponden a datos personales reales.

---

## 2. Colección `user_addresses`

En producción se verificó que `_id` y `formatted_address` son cadenas cuando existen, `user_id` es BSON Int32 y `status` e `is_default` son booleanos. GraphQL verifica el permiso antes de devolver un domicilio. En `product_reviews`, `_id` y `created_at` son cadenas y `product_id`, `rating` y `revision` son BSON Int32.

**Documentos verificados:** 20  
**Índices:** `_id_`, `user_id_1_kind_1_deleted_at_1`  
**Validador:** JSON Schema en modo `strict` (definición completa pendiente de confirmar)

| Campo | Tipo BSON | Descripción | Obligatorio | Restricciones / valores | Relaciones / índices | Ejemplo ficticio |
|---|---|---|---|---|---|---|
| `_id` | `ObjectId` (esperado) | Identificador interno del documento. | Sí | Generado por MongoDB. Único. | Índice `_id_`. | `507f1f77bcf86cd799439011` |
| `address_id` | Pendiente de confirmar | Identificador lógico de la dirección. | Pendiente de confirmar | Sin información verificada. | Posible referencia lógica a dirección; no verificada. | `addr-0001` |
| `address_label` | Pendiente de confirmar | Etiqueta descriptiva de la dirección. | Pendiente de confirmar | Sin información verificada. | Ninguna verificada. | `Casa` |
| `components` | Pendiente de confirmar (posible objeto o arreglo) | Componentes estructurados de la dirección. | Pendiente de confirmar | Estructura no verificada. | Ninguna verificada. | `{ "street": "Calle Ejemplo" }` |
| `country_code` | `String` (observado en GraphQL) | Código de país de la dirección. | Pendiente de confirmar | Valores permitidos no confirmados. | Ninguna verificada. | `MX` |
| `creation_date` | Posible `Date` (pendiente) | Fecha de creación del registro. | Pendiente de confirmar | Formato BSON Date no confirmado. | Ninguna verificada. | `2026-01-01T00:00:00Z` |
| `deleted_at` | Posible `Date` o `null` (pendiente) | Marca lógica de eliminación. | Pendiente de confirmar | `null` si está activo; valor no confirmado. | Forma parte del índice `user_id_1_kind_1_deleted_at_1`. | `null` |
| `deleted_by` | Pendiente de confirmar | Identificador de quien eliminó el registro. | Pendiente de confirmar | Sin información verificada. | Posible referencia lógica a usuario; no verificada. | `usuario_ficticio_001` |
| `delivery_instructions` | Pendiente de confirmar (posible `String`) | Instrucciones de entrega. | Pendiente de confirmar | Sin información verificada. | Ninguna verificada. | `Entregar en recepción` |
| `events` | Pendiente de confirmar (posible arreglo) | Historial de eventos asociados. | Pendiente de confirmar | Estructura no verificada. | Ninguna verificada. | `[]` |
| `formatted_address` | Pendiente de confirmar (posible `String`) | Dirección completa formateada. | Pendiente de confirmar | Sin información verificada. | Ninguna verificada. | `Calle Ejemplo 123, Xicotepec, Puebla, México` |
| `is_default` | `Boolean` (observado en GraphQL) | Indica si es la dirección predeterminada. | Pendiente de confirmar | `true` / `false`; reglas de unicidad no verificadas. | Ninguna verificada. | `false` |
| `kind` | `String` (observado en GraphQL) | Tipo o categoría de la dirección. | Pendiente de confirmar | Valores permitidos no confirmados. | Forma parte del índice `user_id_1_kind_1_deleted_at_1`. | `shipping` |
| `last_update` | Posible `Date` (pendiente) | Fecha de última actualización. | Pendiente de confirmar | Formato BSON Date no confirmado. | Ninguna verificada. | `2026-01-02T00:00:00Z` |
| `latitude` | Posible `Double` o `Decimal128` (pendiente) | Latitud geográfica. | Pendiente de confirmar | Rango y tipo no confirmados. | Ninguna verificada. | `19.0000` |
| `longitude` | Posible `Double` o `Decimal128` (pendiente) | Longitud geográfica. | Pendiente de confirmar | Rango y tipo no confirmados. | Ninguna verificada. | `-97.0000` |
| `order_id` | Pendiente de confirmar | Identificador de la orden asociada. | Pendiente de confirmar | Sin información verificada. | Referencia lógica a orden; no verificada. | `orden-0001` |
| `postgres_address_id` | Pendiente de confirmar (posible entero) | Identificador de la dirección en PostgreSQL. | Pendiente de confirmar | Referencia externa no verificada. | Relación con PostgreSQL no verificada. | `1001` |
| `recipient_name` | Pendiente de confirmar (posible `String`) | Nombre de la persona receptora. | Pendiente de confirmar | Dato personal; no exponer en ejemplos reales. | Ninguna verificada. | `Nombre Ficticio` |
| `recipient_phone` | Pendiente de confirmar (posible `String`) | Teléfono de contacto. | Pendiente de confirmar | Dato personal; no exponer en ejemplos reales. | Ninguna verificada. | `0000000000` |
| `shipping_address_id` | Pendiente de confirmar | Identificador de la dirección de envío. | Pendiente de confirmar | Sin información verificada. | Posible referencia lógica; no verificada. | `ship-0001` |
| `source_address_id` | Pendiente de confirmar | Identificador de la dirección de origen. | Pendiente de confirmar | Sin información verificada. | Posible referencia lógica; no verificada. | `src-0001` |
| `status` | `Boolean` (observado en GraphQL) | Estado lógico de la dirección. | Pendiente de confirmar | `true` / `false`; semántica no confirmada. | Ninguna verificada. | `true` |
| `user_id` | Pendiente de confirmar | Identificador del usuario propietario. | Pendiente de confirmar | Sin información verificada. | Forma parte del índice `user_id_1_kind_1_deleted_at_1`; referencia lógica a usuario. | `usuario_ficticio_001` |

---

## 3. Colección `product_reviews`

**Documentos verificados:** 11  
**Índices:** `_id_`, `user_id_1_order_id_1_product_id_1` (único), `product_id_1_deleted_at_1`  
**Validador:** JSON Schema en modo `strict` (definición completa pendiente de confirmar)

| Campo | Tipo BSON | Descripción | Obligatorio | Restricciones / valores | Relaciones / índices | Ejemplo ficticio |
|---|---|---|---|---|---|---|
| `_id` | `ObjectId` (esperado) | Identificador interno del documento. | Sí | Generado por MongoDB. Único. | Índice `_id_`. | `507f1f77bcf86cd799439012` |
| `comment` | Posible `String` (pendiente) | Comentario de la reseña. | Pendiente de confirmar | Longitud y contenido no confirmados. | Ninguna verificada. | `Producto de ejemplo` |
| `created_at` | Posible `Date` (pendiente) | Fecha de creación de la reseña. | Pendiente de confirmar | Formato BSON Date no confirmado. | Ninguna verificada. | `2026-01-01T00:00:00Z` |
| `deleted_at` | Posible `Date` o `null` (pendiente) | Marca lógica de eliminación. | Pendiente de confirmar | `null` si está activa; valor no confirmado. | Forma parte del índice `product_id_1_deleted_at_1`. | `null` |
| `events` | Pendiente de confirmar (posible arreglo) | Historial de eventos de la reseña. | Pendiente de confirmar | Estructura no verificada. | Ninguna verificada. | `[]` |
| `order_id` | Pendiente de confirmar | Identificador de la orden asociada. | Pendiente de confirmar | Sin información verificada. | Forma parte del índice único `user_id_1_order_id_1_product_id_1`; referencia lógica a orden. | `orden-0001` |
| `product_id` | `Int` (observado en GraphQL) | Identificador del producto reseñado. | Pendiente de confirmar | Sin rango confirmado. | Forma parte del índice único `user_id_1_order_id_1_product_id_1` y del índice `product_id_1_deleted_at_1`. | `101` |
| `rating` | `Int` (observado en GraphQL) | Calificación otorgada. | Pendiente de confirmar | Valores permitidos no confirmados; no asumir un rango sin verificar el validador. | Ninguna verificada. | `5` |
| `revision` | `Int` (observado en GraphQL) | Número de revisión de la reseña. | Pendiente de confirmar | Sin rango confirmado. | Ninguna verificada. | `1` |
| `updated_at` | Posible `Date` (pendiente) | Fecha de última actualización. | Pendiente de confirmar | Formato BSON Date no confirmado. | Ninguna verificada. | `2026-01-02T00:00:00Z` |
| `user_id` | Pendiente de confirmar | Identificador del usuario autor. | Pendiente de confirmar | Sin información verificada. | Forma parte del índice único `user_id_1_order_id_1_product_id_1`; referencia lógica a usuario. | `usuario_ficticio_001` |

### Restricción de unicidad

El índice único `user_id_1_order_id_1_product_id_1` implica que la combinación de esos tres campos no puede repetirse. Su obligatoriedad y tratamiento de valores `null` deben confirmarse con el validador y con la definición exacta del índice.

---

## 4. Colección `sending_tracking`

**Documentos verificados:** 13  
**Índices:** `_id_`, `seller_user_id_1_shipment_status_1`, `postgres_shipment_id_1` (único), `user_id_1_order_id_1`  
**Validador:** JSON Schema en modo `strict` (definición completa pendiente de confirmar)

| Campo | Tipo BSON | Descripción | Obligatorio | Restricciones / valores | Relaciones / índices | Ejemplo ficticio |
|---|---|---|---|---|---|---|
| `_id` | `ObjectId` (esperado) | Identificador interno del documento. | Sí | Generado por MongoDB. Único. | Índice `_id_`. | `507f1f77bcf86cd799439013` |
| `created_at` | Posible `Date` (pendiente) | Fecha de creación del registro de seguimiento. | Pendiente de confirmar | Formato BSON Date no confirmado. | Ninguna verificada. | `2026-01-01T00:00:00Z` |
| `deleted_at` | Posible `Date` o `null` (pendiente) | Marca lógica de eliminación. | Pendiente de confirmar | `null` si está activo; valor no confirmado. | Ninguna verificada. | `null` |
| `deleted_by` | Pendiente de confirmar | Identificador de quien eliminó el registro. | Pendiente de confirmar | Sin información verificada. | Posible referencia lógica a usuario; no verificada. | `usuario_ficticio_001` |
| `delivered_at` | Posible `Date` (pendiente) | Fecha de entrega. | Pendiente de confirmar | Formato y reglas no confirmados. | Ninguna verificada. | `2026-01-03T00:00:00Z` |
| `events` | Pendiente de confirmar (posible arreglo) | Historial de eventos del envío. | Pendiente de confirmar | Estructura no verificada. | Ninguna verificada. | `[]` |
| `fulfillment_type` | `String` (observado en GraphQL) | Tipo de cumplimiento del envío. | Pendiente de confirmar | Valores permitidos no confirmados. | Ninguna verificada. | `delivery` |
| `id` | Pendiente de confirmar | Identificador lógico del registro. | Pendiente de confirmar | Sin información verificada. | Ninguna verificada. | `track-0001` |
| `order_id` | Pendiente de confirmar | Identificador de la orden. | Pendiente de confirmar | Sin información verificada. | Forma parte del índice `user_id_1_order_id_1`; referencia lógica a orden. | `orden-0001` |
| `order_item_id` | Pendiente de confirmar | Identificador del artículo de la orden. | Pendiente de confirmar | Sin información verificada. | Referencia lógica a artículo; no verificada. | `item-0001` |
| `postgres_shipment_id` | Pendiente de confirmar (posible entero) | Identificador del envío en PostgreSQL. | Pendiente de confirmar | Índice único; unicidad verificada. Referencia externa no verificada. | Índice único `postgres_shipment_id_1`. | `2001` |
| `pickup_point_name` | Pendiente de confirmar (posible `String`) | Nombre del punto de recolección. | Pendiente de confirmar | Sin información verificada. | Ninguna verificada. | `Punto Ejemplo` |
| `replacement_status` | `String` (observado en GraphQL) | Estado del reemplazo. | Pendiente de confirmar | Valores permitidos no confirmados. | Ninguna verificada. | `none` |
| `replacement_tracking_number` | Pendiente de confirmar (posible `String`) | Número de seguimiento del reemplazo. | Pendiente de confirmar | Sin información verificada. | Ninguna verificada. | `REP-0001` |
| `return_claim_id` | Pendiente de confirmar | Identificador de la reclamación de devolución. | Pendiente de confirmar | Sin información verificada. | Referencia lógica; no verificada. | `claim-0001` |
| `return_reason` | Pendiente de confirmar (posible `String`) | Motivo de la devolución. | Pendiente de confirmar | Sin información verificada. | Ninguna verificada. | `Motivo ficticio` |
| `return_status` | `String` (observado en GraphQL) | Estado de la devolución. | Pendiente de confirmar | Valores permitidos no confirmados. | Ninguna verificada. | `none` |
| `return_tracking_number` | Pendiente de confirmar (posible `String`) | Número de seguimiento de la devolución. | Pendiente de confirmar | Sin información verificada. | Ninguna verificada. | `RET-0001` |
| `seller_user_id` | Pendiente de confirmar | Identificador del vendedor. | Pendiente de confirmar | Sin información verificada. | Forma parte del índice `seller_user_id_1_shipment_status_1`; referencia lógica a usuario. | `vendedor_ficticio_001` |
| `shipment_status` | `String` (observado en GraphQL) | Estado del envío. | Pendiente de confirmar | `delivered` observado en la vista de resumen; lista completa no confirmada. | Forma parte del índice `seller_user_id_1_shipment_status_1`. | `delivered` |
| `shipped_at` | Posible `Date` (pendiente) | Fecha de envío. | Pendiente de confirmar | Formato y reglas no confirmados. | Ninguna verificada. | `2026-01-02T00:00:00Z` |
| `simulation_only` | `Boolean` (observado en GraphQL) | Indica si el registro es solo de simulación. | Pendiente de confirmar | `true` / `false`; semántica no confirmada. | Ninguna verificada. | `false` |
| `tracking_number` | Pendiente de confirmar (posible `String`) | Número de seguimiento del envío. | Pendiente de confirmar | Sin información verificada. | Ninguna verificada. | `TRK-0001` |
| `user_id` | Pendiente de confirmar | Identificador del usuario asociado. | Pendiente de confirmar | Sin información verificada. | Forma parte del índice `user_id_1_order_id_1`; referencia lógica a usuario. | `usuario_ficticio_001` |

### Restricción de unicidad

El índice único `postgres_shipment_id_1` impide duplicados de ese identificador. La obligatoriedad del campo y el tratamiento de valores `null` deben confirmarse con el validador.

---

## 5. Vistas

Las vistas son de solo lectura y se exponen mediante la API GraphQL. Sus definiciones completas de agregación no estaban disponibles en los archivos fuente; la estructura se documenta a partir de los tipos y proyecciones de GraphQL.

| Vista | Resultados | Propósito inferido | Estructura expuesta | Relación |
|---|---:|---|---|---|
| `bdn240537_review_summary` | 11 | Resumen agregado de reseñas por producto. | `_id` (`Int`), `average_rating` (`Float`), `total_reviews` (`Int`). | `product_reviews`; `_id` coincide con el tipo de `product_id`, relación probable pendiente de confirmar. |
| `bdn240537_active_reviews` | 11 | Subconjunto de reseñas activas. | `product_id` (`Int`), `rating` (`Int`), `revision` (`Int`). | `product_reviews`; criterio de actividad probablemente basado en `deleted_at`, pendiente de confirmar. |
| `bdn240537_shipment_summary` | 1 | Resumen agregado de envíos. | `_id` (`String`), `total_shipments` (`Int`). | `sending_tracking`; reportó 13 envíos con estado `delivered`. El significado exacto de `_id` está pendiente de confirmar. |
| `bdn240537_active_addresses` | 20 | Subconjunto de direcciones activas. | `country_code` (`String`), `kind` (`String`), `is_default` (`Boolean`), `status` (`Boolean`). | `user_addresses`; criterio de actividad pendiente de confirmar. |
| `bdn240537_tracking_by_order` | 10 | Seguimiento agrupado por orden. | `total_shipments` (`Int`), `tracking` (lista de `SendingTracking`). | `sending_tracking`; agrupación por orden inferida, pendiente de confirmar. |

### Nota sobre las vistas

- La vista `bdn240537_review_summary` devuelve 11 resultados, coincidiendo con los 11 documentos de `product_reviews`; esto sugiere una fila por producto, pero no se verificó la definición de la agregación.
- La vista `bdn240537_active_reviews` también devuelve 11 resultados; el criterio exacto de "activa" no está documentado en los archivos disponibles.
- La vista `bdn240537_shipment_summary` devuelve una sola fila y reportó 13 envíos `delivered`.
- La vista `bdn240537_active_addresses` devuelve 20 resultados, igual que la colección `user_addresses`.
- La vista `bdn240537_tracking_by_order` devuelve 10 filas agrupadas por orden.

---

## 6. Resumen de índices

| Colección | Índice | Tipo | Campos |
|---|---|---|---|
| `user_addresses` | `_id_` | Único por defecto | `_id` |
| `user_addresses` | `user_id_1_kind_1_deleted_at_1` | Compuesto | `user_id`, `kind`, `deleted_at` |
| `product_reviews` | `_id_` | Único por defecto | `_id` |
| `product_reviews` | `user_id_1_order_id_1_product_id_1` | Único | `user_id`, `order_id`, `product_id` |
| `product_reviews` | `product_id_1_deleted_at_1` | Compuesto | `product_id`, `deleted_at` |
| `sending_tracking` | `_id_` | Único por defecto | `_id` |
| `sending_tracking` | `seller_user_id_1_shipment_status_1` | Compuesto | `seller_user_id`, `shipment_status` |
| `sending_tracking` | `postgres_shipment_id_1` | Único | `postgres_shipment_id` |
| `sending_tracking` | `user_id_1_order_id_1` | Compuesto | `user_id`, `order_id` |

**Total:** 9 índices.

---

## 7. Información pendiente de confirmar

Para completar este diccionario con precisión documental se requiere:

1. Exportar las definiciones completas de los validadores JSON Schema de las tres colecciones.
2. Confirmar el tipo BSON exacto de cada campo mediante consultas de agregación o `$type`.
3. Confirmar obligatoriedad, valores permitidos y reglas de negocio de cada campo.
4. Documentar las definiciones de las cinco vistas.
5. Confirmar las relaciones lógicas con MySQL y con la extensión PostgreSQL, para las cuales no hubo acceso autorizado.
6. Verificar el tratamiento de datos personales en `recipient_name` y `recipient_phone`, y aplicar las medidas de protección correspondientes.

Mientras estos puntos no se confirmen, las celdas marcadas como **Pendiente de confirmar** deben tratarse como información no verificada.
