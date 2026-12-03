# Mutaciones GraphQL

El esquema público actual registra mutaciones operativas y seguras; la afirmación histórica de que todas las mutaciones están deshabilitadas ya no aplica.

| Operación | Acción | Colección |
|---|---|---|
| `createAddress` / `updateAddress` / `deleteAddress` | CREATE / UPDATE / DELETE | `col_users_adress` |
| `createReview` / `updateReview` / `deleteReview` | CREATE / UPDATE / DELETE | `col_products_reviews` |
| `createShipmentTracking` / `updateShipmentTracking` / `deleteShipmentTracking` | CREATE / UPDATE / DELETE | `col_shipment_tracking` |

La autorización valida identidad Bearer, rol, propietario, formato BSON/JSON Schema y referencias SQL disponibles. Los estados de órdenes PostgreSQL no se modifican. Las mutaciones registran eventos en `col_logs` mediante la cuenta insert-only de auditoría.

Las nueve mutaciones se ejecutaron en producción con documentos académicos temporales y se comprobó su limpieza. Las respuestas y código completo están en [`consultas.md`](./consultas.md). El CRUD histórico de productos de prueba que permanece en el archivo del servidor no está conectado a ningún esquema publicado y no crea colecciones de la base operativa.
