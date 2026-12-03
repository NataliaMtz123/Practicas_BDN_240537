# Vistas

| Vista | Resultados | Propósito inferido | Estructura expuesta |
|---|---:|---|---|
| `bdn240537_review_summary` | 11 | Resumen agregado de reseñas por producto | `_id` (`Int`), `average_rating` (`Float`), `total_reviews` (`Int`) |
| `bdn240537_active_reviews` | 11 | Subconjunto de reseñas activas | `product_id` (`Int`), `rating` (`Int`), `revision` (`Int`) |
| `bdn240537_shipment_summary` | 1 | Resumen agregado de envíos | `_id` (`String`), `total_shipments` (`Int`) |
| `bdn240537_active_addresses` | 20 | Subconjunto de direcciones activas | `country_code` (`String`), `kind` (`String`), `is_default` (`Boolean`), `status` (`Boolean`) |
| `bdn240537_tracking_by_order` | 10 | Seguimiento agrupado por orden | `total_shipments` (`Int`), `tracking` (lista de `SendingTracking`) |

## Observaciones

- `bdn240537_shipment_summary` reportó 13 envíos con estado `delivered`.
- `bdn240537_review_summary` devuelve 11 resultados, igual que los documentos de `product_reviews`.
- `bdn240537_active_reviews` devuelve 11 resultados; el criterio exacto de actividad está pendiente de confirmar.
- `bdn240537_active_addresses` devuelve 20 resultados, igual que `user_addresses`.
- `bdn240537_tracking_by_order` devuelve 10 filas agrupadas por orden.

Las definiciones completas de las agregaciones no estaban disponibles en los archivos fuente. No deben recrearse sin acceso autorizado al entorno de producción.
