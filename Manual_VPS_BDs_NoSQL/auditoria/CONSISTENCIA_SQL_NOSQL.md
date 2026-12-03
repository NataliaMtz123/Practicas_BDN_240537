# Auditoría de consistencia SQL–NoSQL en producción

Fecha de comprobación: 3 de diciembre de 2026. El resultado procede de lecturas ejecutadas en el VPS, no de una simulación.

## PostgreSQL

`ecommerce` conserva exactamente `public.tb_buyer_orders`, `public.tb_logs`, `public.tb_products` y `public.tb_users`: 10, 3, 10 y 10 filas, respectivamente (33 en total). El ETL inspeccionó únicamente esas cuatro tablas y abrió la extracción en una transacción de solo lectura. No se ejecutó DDL ni DML de negocio en PostgreSQL.

## MongoDB operativo

`db_test` contiene exactamente cuatro colecciones nativas, cinco vistas y `system.views`. Las colecciones funcionales tienen 10 documentos cada una. `col_logs` conserva los 59 eventos de la línea base y contiene eventos posteriores reales de ETL y GraphQL. Después de la prueba de persistencia se observaron 427 eventos (355 GraphQL); cinco incluyen IP verificable y 350 la dejan nula. El detalle se conserva en [el manifiesto de consistencia de producción](MANIFIESTO_CONSISTENCIA_PRODUCCION.json). El conteo de auditoría es acumulativo.

| Colección | Referencia comprobada en PostgreSQL | Campos documentales complementarios |
|---|---|---|
| `col_users_adress` | `user_id → tb_users.id` | Identificador documental y atributos académicos de domicilio |
| `col_products_reviews` | `user_id → tb_users.id`; `product_id → tb_products.id`; `product_sku = tb_products.sku` | Comentario, calificación, fecha e identificador de reseña; `verified_purchase: false` |
| `col_shipment_tracking` | `seller_order_id → tb_buyer_orders.id`; `seller_user_id = tb_buyer_orders.seller_id`; `order_status = fulfillment_status` | Paquete, transportista, tracking y eventos simulados |

## Resultado relacional por documento

La auditoría reproducible [`scripts/auditoria_produccion.py`](../scripts/auditoria_produccion.py) evaluó cada relación obligatoria en el destino de producción:

- 10 referencias de domicilio a usuario.
- 20 referencias de reseñas a usuario y producto (incluida coincidencia del SKU).
- 30 comprobaciones de seguimientos: orden, vendedor de la orden y estado de cumplimiento.
- **60 evaluaciones, 60 válidas, cero inválidas, cero referencias sin tipo compatible y cero relaciones no verificables.**
- No existe seguimiento para la orden 10 cancelada. El segundo paquete de la orden 2 tiene un `package_no` distinto y `simulation_only: true`.

El total incluye los IDs SQL usados en cada fila del JSON. Los comentarios, domicilios, calificaciones y eventos son contenido de demostración de MongoDB, no datos extraídos de PostgreSQL. No se afirma que una reseña corresponda a una compra verificada: las diez tienen `verified_purchase: false`.

## ETL e idempotencia

El primer `--apply` de producción dejó 10 domicilios sin cambios, creó siete reseñas y tres seguimientos; las tres reseñas y siete seguimientos anteriores se preservaron sin cambios. La segunda ejecución `--apply` dejó los 30 documentos sin cambios. Ambos manifiestos registran por campo la fuente SQL o documental y los resultados por documento. Véanse [`MANIFIESTO_EXTRACCION.json`](MANIFIESTO_EXTRACCION.json) y [`MANIFIESTO_IDEMPOTENCIA_PRODUCCION.json`](MANIFIESTO_IDEMPOTENCIA_PRODUCCION.json).

## Vistas, índices y validadores

Las cinco vistas actuales se consultaron individualmente: `vw_logs_denied` (conteo en el manifiesto), `vw_public_reviews` (10), `vw_seller_reviews` (0), `vw_shipments_in_transit` (3) y `vw_user_addresses` (10). La vista de reseñas por vendedor permanece vacía porque las cuatro tablas SQL no establecen una relación producto–vendedor comprobable.

Los tres validadores de las colecciones funcionales mantienen `validationLevel: strict` y `validationAction: error`; todos los documentos existentes pasaron `validate`. Un documento incompleto de prueba fue rechazado en cada colección con error MongoDB 121 y no quedó almacenado. Las pruebas `explain("executionStats")` para domicilio, reseña y orden usaron, respectivamente, `user_id_1_status_1`, `product_id_1_status_1` y `seller_order_id_1`; cada una examinó una clave y un documento para recuperar uno.

## Límite del modelo

Las referencias del resultado se limitan a columnas existentes. No se añadieron tablas, columnas ni claves foráneas SQL; MongoDB conserva identidades y contenido propios. Las tablas históricas que se usaron en análisis anteriores y los volcados de 44 documentos permanecen fuera del catálogo operativo; no se restauraron dentro de `db_test`.
