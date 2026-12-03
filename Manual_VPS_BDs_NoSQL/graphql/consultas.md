# Catálogo GraphQL de producción

Los resultados y operaciones de este catálogo se comprobaron contra el VPS el 3 de diciembre de 2026. Los IDs de las mutaciones pertenecen a documentos temporales que ya fueron eliminados. Para volver a probar, ejecutar CREATE, copiar el ID nuevo devuelto y usarlo en UPDATE/DELETE.

## Autenticación

- Endpoint principal: `https://xicode.site/graphql`.
- Compatibilidad/seguimiento: `https://xicode.site/graphql?version=1`.
- Headers JSON: `Content-Type: application/json`.
- Consultas públicas: sin Bearer para reseñas y seguimientos.
- Domicilios y mutaciones: `Authorization: Bearer <TOKEN_TEMPORAL_PRIVADO>`.
- Los tokens de prueba están solo en el archivo local ignorado `auditoria/privado/graphql-test-tokens.json`; tienen vencimiento. No subirlo ni copiar el valor del token a capturas.

Ejemplo PowerShell para preparar el header sin imprimir el token:

```powershell
$privateTokens = Get-Content .\auditoria\privado\graphql-test-tokens.json -Raw | ConvertFrom-Json
$headers = @{ Authorization = "Bearer $($privateTokens.tokens.graphql_buyer_6)" }
```

Para consultar domicilios de otro titular, usar el token temporal `graphql_admin` o `graphql_superadmin`. Los usuarios no autenticados no pueden consultar direcciones ni ejecutar mutaciones.

## Consultas principales (`Root → Query`)

### `allReviews`

Endpoint: principal · Rol: público (`not_registered` incluido) · Colección: `col_products_reviews` · Auditoría: un evento `Read/success` en `col_logs`.

```graphql
query AllReviews {
  allReviews {
    product_id
    rating
  }
}
```

Resultado real: 10 reseñas.

```json
{"data":{"allReviews":[{"product_id":9,"rating":5},{"product_id":2,"rating":4},{"product_id":1,"rating":5},{"product_id":3,"rating":5},{"product_id":4,"rating":3},{"product_id":6,"rating":4},{"product_id":5,"rating":4},{"product_id":7,"rating":5},{"product_id":8,"rating":2},{"product_id":10,"rating":4}]}}
```

### `reviewsByProduct(productId)`

Endpoint: principal · Rol: público · Colección: `col_products_reviews` · Auditoría: `Read/success`.

```graphql
query ReviewsByProduct($productId: Int!) {
  reviewsByProduct(productId: $productId) {
    product_id
    rating
  }
}
```

Variables: `{"productId":9}`.

```json
{"data":{"reviewsByProduct":[{"product_id":9,"rating":5}]}}
```

El argumento correcto es `productId`.

### `reviewsPaginated(page, limit)`

Endpoint: principal · Rol: público · Colección: `col_products_reviews` · Auditoría: `Read/success` por página.

```graphql
query ReviewsPaginated($page: Int!, $limit: Int!) {
  reviewsPaginated(page: $page, limit: $limit) {
    items { product_id rating }
    total
    page
    limit
    totalPages
  }
}
```

Variables por llamada: `{"page":1,"limit":2}`; incrementar `page` hasta 5. Resultados reales:

```json
{"data":{"reviewsPaginated":{"items":[{"product_id":9,"rating":5},{"product_id":2,"rating":4}],"total":10,"page":1,"limit":2,"totalPages":5}}}
{"data":{"reviewsPaginated":{"items":[{"product_id":1,"rating":5},{"product_id":3,"rating":5}],"total":10,"page":2,"limit":2,"totalPages":5}}}
{"data":{"reviewsPaginated":{"items":[{"product_id":4,"rating":3},{"product_id":6,"rating":4}],"total":10,"page":3,"limit":2,"totalPages":5}}}
{"data":{"reviewsPaginated":{"items":[{"product_id":5,"rating":4},{"product_id":7,"rating":5}],"total":10,"page":4,"limit":2,"totalPages":5}}}
{"data":{"reviewsPaginated":{"items":[{"product_id":8,"rating":2},{"product_id":10,"rating":4}],"total":10,"page":5,"limit":2,"totalPages":5}}}
```

### `userAddresses(userId)`

Endpoint: principal · Rol: buyer del mismo ID, admin o superadmin · Colección: `col_users_adress` · Auditoría: `Read/success`; accesos denegados también se registran.

```graphql
query UserAddresses($userId: Int!) {
  userAddresses(userId: $userId) {
    id
    user_id
    status
  }
}
```

Variables: `{"userId":6}`. Header Bearer de `graphql_buyer_6`.

```json
{"data":{"userAddresses":[{"id":"demo:address:user:6","user_id":6,"status":true}]}}
```

Sin token, la respuesta reportó `UNAUTHENTICATED`. Buyer 6 al solicitar user 1 recibió `FORBIDDEN`.

## Compatibilidad y seguimiento

### `sendingTracking(limit)`

Endpoint: `https://xicode.site/graphql?version=1` · Roles: público, support y seller (seller recibe solo registros propios; buyer recibe `FORBIDDEN`) · Colección: `col_shipment_tracking` · Auditoría: evento `Read`.

```graphql
query SeguimientoDemo($limit: Int!) {
  sendingTracking(limit: $limit) {
    seller_order_id
    shipment_status
    simulation_only
  }
}
```

Variables: `{"limit":10}`. La llamada pública comprobada devolvió 10 documentos; aparecen las órdenes 1–9 y el segundo paquete simulado de la orden 2. La orden 10 cancelada no aparece. Todos los estados de transporte son documentales/simulados, no eventos extraídos de una tabla SQL.

## Mutaciones (`Root → Mutation`)

Todas usan el endpoint principal. Los writes generan `pending` y luego `success` en `col_logs`; denegaciones generan `denied`. Ninguna mutación altera los estados originales de órdenes PostgreSQL ni escribe `col_logs` directamente.

### `createAddress(input)` — CREATE

Rol: buyer para su propio `userId`, admin o superadmin. Valida `tb_users.id` y el JSON Schema. Colección: `col_users_adress`.

```graphql
mutation CreateAddress($input: AddressInput!) {
  createAddress(input: $input) { id user_id status }
}
```

Variables: `{"input":{"street":"Calle temporal de prueba","exteriorNumber":"1","neighborhood":"Pruebas","city":"Xicotepec","state":"Puebla","postalCode":"73080"}}`.

Resultado real: `{"data":{"createAddress":{"id":"graphql:address:434dfea7-fd4d-4391-9338-ebbbf03df130","user_id":6,"status":true}}}`. El documento se leyó, actualizó y eliminó en la misma prueba.

### `updateAddress(id, street)` — UPDATE

Rol: propietario, admin o superadmin. Solo modifica atributos de domicilio permitidos.

```graphql
mutation UpdateAddress($id: ID!) {
  updateAddress(id: $id, street: "Calle temporal actualizada") {
    id
    formatted_address
  }
}
```

Variables: `{"id":"<ID devuelto por createAddress>"}`. Resultado real: `{"data":{"updateAddress":{"id":"graphql:address:434dfea7-fd4d-4391-9338-ebbbf03df130","formatted_address":"Calle temporal actualizada, 1, Pruebas, Xicotepec, Puebla, 73080"}}}`.

### `deleteAddress(id)` — DELETE

Rol: propietario, admin o superadmin.

```graphql
mutation DeleteAddress($id: ID!) { deleteAddress(id: $id) }
```

Variable `id` del documento temporal devuelto por `createAddress`. La operación permite retirar ese domicilio y comprobar que la colección conserva sus diez documentos funcionales.

Resultado real: `{"data":{"deleteAddress":true}}`; el ID temporal dejó de estar disponible y el total final siguió en 10.

### `createReview(productId, rating, comment)` — CREATE

Rol: buyer para sí mismo, admin o superadmin. Comprueba usuario/producto/SKU SQL. La compra verificada se fuerza a `false`.

```graphql
mutation CreateReview {
  createReview(productId: 1, rating: 3, comment: "Reseña temporal controlada") {
    id user_id product_id rating verified_purchase
  }
}
```

Resultado real: `{"data":{"createReview":{"id":"graphql:review:d4609f7c-4dc7-40e6-9089-3e515bde9390","user_id":6,"product_id":1,"rating":3,"verified_purchase":false}}}`.

### `updateReview(id, rating)` — UPDATE

Rol: propietario, admin o superadmin.

```graphql
mutation UpdateReview($id: ID!) {
  updateReview(id: $id, rating: 4) { id rating }
}
```

Variable `id` devuelta por `createReview`. La operación permite modificar la calificación de la reseña.

Resultado real: `{"data":{"updateReview":{"id":"graphql:review:d4609f7c-4dc7-40e6-9089-3e515bde9390","rating":4}}}`.

### `deleteReview(id)` — DELETE

```graphql
mutation DeleteReview($id: ID!) { deleteReview(id: $id) }
```

Variable `id` devuelta por `createReview`. La operación retira la reseña temporal.

Resultado real: `{"data":{"deleteReview":true}}`; no se eliminó una reseña funcional.

### `createShipmentTracking(...)` — CREATE

Rol: seller de la orden, admin o superadmin. Comprueba ID, vendedor y estado contra `tb_buyer_orders`; deniega órdenes canceladas y vendedores ajenos. No actualiza la orden SQL.

```graphql
mutation CreateShipment {
  createShipmentTracking(sellerOrderId: 4, trackingNumber: "TEMP-CRUD-240537",
    carrier: "Demo carrier", packageNo: 99, simulationOnly: true) {
    id seller_order_id status simulation_only
  }
}
```

Resultado real: `{"data":{"createShipmentTracking":{"id":"graphql:shipment:acb0f767-acb8-429f-b8c0-c51c2602eb64","seller_order_id":4,"status":"pending","simulation_only":true}}}`.

### `updateShipmentTracking(id, carrier)` — UPDATE

Rol: vendedor titular, admin o superadmin. No permite modificar el estado del envío.

```graphql
mutation UpdateShipment($id: ID!) {
  updateShipmentTracking(id: $id, carrier: "Updated demo carrier") { id seller_order_id }
}
```

Variable `id` devuelta por `createShipmentTracking`. La operación permite actualizar el transportista.

Resultado real: `{"data":{"updateShipmentTracking":{"id":"graphql:shipment:acb0f767-acb8-429f-b8c0-c51c2602eb64","seller_order_id":4}}}`.

### `deleteShipmentTracking(id)` — DELETE

```graphql
mutation DeleteShipment($id: ID!) { deleteShipmentTracking(id: $id) }
```

Variable `id` devuelta por `createShipmentTracking`. La operación retira el seguimiento temporal.

Resultado real: `{"data":{"deleteShipmentTracking":true}}`; el documento temporal fue eliminado. La colección final conserva 10 seguimientos.

## Rechazos comprobados

| Prueba | Token/rol | Resultado real |
|---|---|---|
| Domicilio sin autenticación | Sin token | `UNAUTHENTICATED` |
| Mutación sin autenticación | Sin token | `UNAUTHENTICATED` |
| Buyer consulta user 1 | buyer 6 | `FORBIDDEN` |
| Buyer actualiza reseña de user 2 | buyer 6 | `FORBIDDEN` |
| Common intenta crear domicilio | common | `FORBIDDEN` |
| Seller 4 intenta asociarse a orden 2/seller 2 | seller 4 | `FORBIDDEN` |
| Buyer crea reseña con `productId: 2147483647` | buyer 6 | `BAD_USER_INPUT` |
| Buyer consulta seguimientos de compatibilidad | buyer 6 | `FORBIDDEN` |

Las denegaciones reales se registraron en `col_logs` y la vista `vw_logs_denied`. Los encabezados de autorización nunca forman parte de la auditoría.
