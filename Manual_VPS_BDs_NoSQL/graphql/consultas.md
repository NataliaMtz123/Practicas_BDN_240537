# Consultas GraphQL de `db_test`

Usa `POST https://xicode.site/graphql` con `Content-Type: application/json` y las propiedades `query` y `variables`. En Postman también puedes usar Body → GraphQL.

| Campo de Query | Argumentos | Retorno | Colección |
|---|---|---|---|
| `allReviews` | Ninguno | `[Review]` | `col_products_reviews` |
| `reviewsByProduct` | `productId: Int!` positivo | `[Review]` | `col_products_reviews` |
| `reviewsPaginated` | `page: Int! = 1`, `limit: Int! = 10` (máximo 100) | `ReviewPage` | `col_products_reviews` |
| `userAddresses` | `userId: Int!` positivo, con permiso Bearer para ese usuario | `[Address]` | `col_users_adress` |

Los cuatro resolvers homónimos se definen en [public-schema.js](src/public-schema.js).

### allReviews

Lista todas las reseñas, sin filtro de estado, ordenadas por su identificador original. `Review` contiene `id: ID`, `product_id: Int`, `rating: Int`, `revision: Int` y `created_at: String`. La proyección pública omite el texto libre y los identificadores de autores.

```graphql
query ExampleQuery {
  allReviews { product_id rating }
}
```

Variables `{}`. La ejecución HTTPS recuperó 11 reseñas.

### reviewsByProduct

```graphql
query ReviewsByProduct($productId: Int!) {
  reviewsByProduct(productId: $productId) { product_id rating }
}
```

Variables `{"productId":1}`. Respuesta real `{"data":{"reviewsByProduct":[{"product_id":1,"rating":5}]}}`. Sin coincidencias devuelve `[]`.

### reviewsPaginated

```graphql
query ReviewsPaginated($page: Int!, $limit: Int!) {
  reviewsPaginated(page: $page, limit: $limit) {
    items { product_id rating }
    total page limit totalPages hasNextPage hasPreviousPage
  }
}
```

Variables `{"page":2,"limit":5}`. La ejecución devolvió cinco elementos, `total: 11`, `totalPages: 3` y ambos indicadores en `true`. MongoDB aplica el desplazamiento y el límite. Fuera de rango, `items` es una lista vacía. Con una colección vacía, `totalPages` es 0 y ambos indicadores son falsos.

### userAddresses

```graphql
query UserAddresses($userId: Int!) {
  userAddresses(userId: $userId) { kind status }
}
```

En las variables sustituye el marcador en `{"userId": ID_AUTORIZADO}` por el entero autorizado. En **Headers** de Apollo Sandbox añade la clave `Authorization` y el valor `Bearer <token>`. En producción la consulta selecciona domicilios activos. Devuelve `[]` si el usuario autorizado no tiene coincidencias, `UNAUTHENTICATED` sin credencial vigente y `FORBIDDEN` si el token corresponde a otro usuario.

`Address` ofrece `id: ID`, `user_id: Int`, `formatted_address: String`, `country_code: String`, `kind: String`, `is_default: Boolean` y `status: Boolean`. Los valores ausentes son `null`. La API omite destinatarios, teléfonos e instrucciones.

#### Configurar un permiso de domicilio

Genera 32 bytes aleatorios con `openssl rand -hex 32` y guárdalos en un archivo privado. Usa `tr -d '\n' < archivo-privado | sha256sum` para calcular la huella SHA-256. En el objeto JSON privado `GRAPHQL_ETL_ADDRESS_GRANTS`, agrega esa huella como clave y un objeto con `userId` y `expiresAt` (milisegundos Unix UTC) como valor. Las asignaciones anteriores con un entero siguen vigentes. Conserva las demás entradas y recrea solo GraphQL con `docker compose up -d --no-deps graphql`. La caducidad se aplica en cada solicitud. Para revocar antes del vencimiento, retira la entrada y recrea el servicio. El token es opaco y su alcance se limita al usuario asignado.

Los accesos autorizados y denegados del resolver protegido generan eventos reales en `col_logs`. `vw_logs_denied` proyecta las denegaciones para operaciones administrativas. Las consultas públicas de reseñas y seguimiento quedan fuera de esta instrumentación.

## Catálogo heredado

[Abrir el Sandbox de seguimiento](https://xicode.site/graphql?version=1) para ejecutar `sendingTracking` con `seller_order_id`, `shipment_status` y `simulation_only`.

En la prueba aislada del modelo de cuatro tablas, las reseñas se publican con verified_purchase en false. Las consultas sendingTracking, shipmentSummary y trackingByOrder de v1 usan los documentos canónicos al seleccionar el modo ETL. El identificador seller_order_id se refiere a tb_buyer_orders.id. Los envíos de esta fixture muestran simulation_only en true. La configuración pública permanece en modo histórico hasta aprobar el plan corregido.

La API HTTPS ya lee el conjunto operativo. Las consultas de v1 de direcciones, reseñas, seguimiento y resúmenes usan las colecciones canónicas. Las proyecciones de direcciones de v1 se limitan al país y el estado, sin identificadores de usuarios. Para comprobar domicilios de un usuario, utiliza la operación principal con su permiso Bearer.

La verificación de esta auditoría por HTTPS devolvió 13 elementos en `sendingTracking`, 20 en `activeAddresses`, 11 en `activeReviews`, 11 en `reviewSummary`, 1 en `shipmentSummary` y 10 en `trackingByOrder`. Las mutaciones funcionales de domicilios, reseñas y envíos quedan pendientes de la recuperación relacional y la autorización de la superficie de escritura.

Para las consultas históricas siguientes, añade `?version=1` a la URL `/graphql`. La ruta `/health` se conserva. Las mutaciones de prueba siguen fuera de ambos esquemas.

**Proyecto:** Manual VPS — Bases de Datos NoSQL  
**Endpoint:** `https://graphql240537.148-113-247-81.sslip.io/graphql`  
**Endpoint local:** `http://127.0.0.1:4000/graphql`  
**Health:** `https://graphql240537.148-113-247-81.sslip.io/health`  
**Base de datos:** `db_test`  
**Fecha de referencia:** 2 de diciembre de 2026

---

## 1. Características generales

La API fue implementada con Node.js 22, Express, `graphql-http` y el controlador oficial de MongoDB para Node.js.

### Esquema actual

- Solo se registra el tipo `Query` en el esquema.
- El tipo `Mutation` permanece definido en el código, pero **no está asociado al esquema**; por lo tanto, las mutaciones no son accesibles públicamente.
- Las consultas nuevas de negocio son de solo lectura.
- Las consultas nuevas aplican proyecciones de campos permitidos.
- Las consultas nuevas aceptan `limit` con valor predeterminado `100` y rango válido de `1` a `100`.
- Las consultas nuevas aplican `maxTimeMS(5000)`.
- Las consultas históricas `productos`, `producto`, `productosPrueba` y `productoPrueba` continúan disponibles, pero no aplican límite ni proyección.

### Formato de invocación

Todas las consultas se envían por `POST` al endpoint `/graphql` con `Content-Type: application/json` y un cuerpo con la forma:

```json
{
  "query": "query { ... }",
  "variables": { }
}
```

### Health check

```bash
curl.exe -s https://graphql240537.148-113-247-81.sslip.io/health
```

Respuesta esperada:

```json
{"status":"ok","servicio":"GraphQL","database":"db_test"}
```

---

## 2. Consultas nuevas de solo lectura

### 2.1. `userAddresses`

| Aspecto | Detalle |
|---|---|
| Propósito | Listar direcciones de usuario desde `user_addresses`. |
| Tipo de retorno | `[UserAddress]` |
| Argumentos | `limit: Int` opcional; predeterminado `100`; válido de `1` a `100`. |
| Campos permitidos | `country_code`, `kind`, `is_default`, `status` |
| Proyección | `_id: 0`, `country_code: 1`, `kind: 1`, `is_default: 1`, `status: 1` |
| Restricción | `maxTimeMS(5000)`; solo lectura. |

**Sintaxis GraphQL**

```graphql
query UserAddresses($limit: Int) {
  userAddresses(limit: $limit) {
    country_code
    kind
    is_default
    status
  }
}
```

**PowerShell**

```powershell
$body = @{
  query = 'query($limit: Int) { userAddresses(limit: $limit) { country_code kind is_default status } }'
  variables = @{ limit = 5 }
} | ConvertTo-Json

Invoke-RestMethod `
  -Uri "https://graphql240537.148-113-247-81.sslip.io/graphql" `
  -Method Post `
  -ContentType "application/json" `
  -Body $body
```

**cURL**

```bash
curl.exe -s -X POST "https://graphql240537.148-113-247-81.sslip.io/graphql" \
  -H "Content-Type: application/json" \
  --data-raw '{"query":"query($limit: Int) { userAddresses(limit: $limit) { country_code kind is_default status } }","variables":{"limit":5}}'
```

**Resultado esperado**

Una lista de hasta cinco objetos con los cuatro campos permitidos. No se devuelve `_id` ni datos personales como nombre o teléfono.

```json
{
  "data": {
    "userAddresses": [
      {
        "country_code": "MX",
        "kind": "shipping",
        "is_default": false,
        "status": true
      }
    ]
  }
}
```

**Restricciones de seguridad**

- Solo lectura.
- Proyección cerrada a cuatro campos.
- Límite máximo de 100.
- Tiempo máximo de ejecución de 5 segundos.

---

### 2.2. `productReviews`

| Aspecto | Detalle |
|---|---|
| Propósito | Listar reseñas desde `product_reviews`. |
| Tipo de retorno | `[ProductReview]` |
| Argumentos | `limit: Int` opcional; predeterminado `100`; válido de `1` a `100`. |
| Campos permitidos | `product_id`, `rating`, `revision` |
| Proyección | `_id: 0`, `product_id: 1`, `rating: 1`, `revision: 1` |
| Restricción | `maxTimeMS(5000)`; solo lectura. |

**Sintaxis GraphQL**

```graphql
query ProductReviews($limit: Int) {
  productReviews(limit: $limit) {
    product_id
    rating
    revision
  }
}
```

**PowerShell**

```powershell
$body = @{
  query = 'query($limit: Int) { productReviews(limit: $limit) { product_id rating revision } }'
  variables = @{ limit = 10 }
} | ConvertTo-Json

Invoke-RestMethod `
  -Uri "https://graphql240537.148-113-247-81.sslip.io/graphql" `
  -Method Post `
  -ContentType "application/json" `
  -Body $body
```

**cURL**

```bash
curl.exe -s -X POST "https://graphql240537.148-113-247-81.sslip.io/graphql" \
  -H "Content-Type: application/json" \
  --data-raw '{"query":"query($limit: Int) { productReviews(limit: $limit) { product_id rating revision } }","variables":{"limit":10}}'
```

**Resultado esperado**

```json
{
  "data": {
    "productReviews": [
      {
        "product_id": 101,
        "rating": 5,
        "revision": 1
      }
    ]
  }
}
```

Los valores anteriores son ficticios.

**Restricciones de seguridad**

- Solo lectura.
- No expone `comment`, `user_id`, `order_id` ni `_id`.
- Límite máximo de 100.

---

### 2.3. `sendingTracking`

| Aspecto | Detalle |
|---|---|
| Propósito | Listar registros de seguimiento desde `sending_tracking`. |
| Tipo de retorno | `[SendingTracking]` |
| Argumentos | `limit: Int` opcional; predeterminado `100`; válido de `1` a `100`. |
| Campos permitidos | `fulfillment_type`, `shipment_status`, `return_status`, `replacement_status`, `simulation_only` |
| Proyección | `_id: 0` y los cinco campos permitidos. |
| Restricción | `maxTimeMS(5000)`; solo lectura. |

**Sintaxis GraphQL**

```graphql
query SendingTracking($limit: Int) {
  sendingTracking(limit: $limit) {
    fulfillment_type
    shipment_status
    return_status
    replacement_status
    simulation_only
  }
}
```

**PowerShell**

```powershell
$body = @{
  query = 'query($limit: Int) { sendingTracking(limit: $limit) { fulfillment_type shipment_status return_status replacement_status simulation_only } }'
  variables = @{ limit = 10 }
} | ConvertTo-Json

Invoke-RestMethod `
  -Uri "https://graphql240537.148-113-247-81.sslip.io/graphql" `
  -Method Post `
  -ContentType "application/json" `
  -Body $body
```

**cURL**

```bash
curl.exe -s -X POST "https://graphql240537.148-113-247-81.sslip.io/graphql" \
  -H "Content-Type: application/json" \
  --data-raw '{"query":"query($limit: Int) { sendingTracking(limit: $limit) { fulfillment_type shipment_status return_status replacement_status simulation_only } }","variables":{"limit":10}}'
```

**Resultado esperado**

```json
{
  "data": {
    "sendingTracking": [
      {
        "fulfillment_type": "delivery",
        "shipment_status": "delivered",
        "return_status": "none",
        "replacement_status": "none",
        "simulation_only": false
      }
    ]
  }
}
```

Los valores anteriores son ficticios y no representan un envío real.

**Restricciones de seguridad**

- Solo lectura.
- No expone números de seguimiento, identificadores de orden ni datos personales.
- Límite máximo de 100.

---

### 2.4. `reviewSummary`

| Aspecto | Detalle |
|---|---|
| Propósito | Consultar el resumen agregado de reseñas desde `bdn240537_review_summary`. |
| Tipo de retorno | `[ReviewSummary]` |
| Argumentos | `limit: Int` opcional; predeterminado `100`; válido de `1` a `100`. |
| Campos permitidos | `_id` (`Int`), `average_rating` (`Float`), `total_reviews` (`Int`) |
| Proyección | `_id: 1`, `average_rating: 1`, `total_reviews: 1` |
| Restricción | `maxTimeMS(5000)`; solo lectura. |

**Sintaxis GraphQL**

```graphql
query ReviewSummary($limit: Int) {
  reviewSummary(limit: $limit) {
    _id
    average_rating
    total_reviews
  }
}
```

**PowerShell**

```powershell
$body = @{
  query = 'query($limit: Int) { reviewSummary(limit: $limit) { _id average_rating total_reviews } }'
  variables = @{ limit = 10 }
} | ConvertTo-Json

Invoke-RestMethod `
  -Uri "https://graphql240537.148-113-247-81.sslip.io/graphql" `
  -Method Post `
  -ContentType "application/json" `
  -Body $body
```

**cURL**

```bash
curl.exe -s -X POST "https://graphql240537.148-113-247-81.sslip.io/graphql" \
  -H "Content-Type: application/json" \
  --data-raw '{"query":"query($limit: Int) { reviewSummary(limit: $limit) { _id average_rating total_reviews } }","variables":{"limit":10}}'
```

**Resultado esperado**

```json
{
  "data": {
    "reviewSummary": [
      {
        "_id": 101,
        "average_rating": 4.5,
        "total_reviews": 3
      }
    ]
  }
}
```

La vista devolvió 11 resultados durante la auditoría. El `_id` es de tipo `Int`; su significado exacto está pendiente de confirmar, aunque coincide con el tipo de `product_id`.

**Restricciones de seguridad**

- Solo lectura.
- Expone únicamente el identificador y dos métricas agregadas.
- Límite máximo de 100.

---

### 2.5. `activeReviews`

| Aspecto | Detalle |
|---|---|
| Propósito | Listar reseñas activas desde `bdn240537_active_reviews`. |
| Tipo de retorno | `[ProductReview]` |
| Argumentos | `limit: Int` opcional; predeterminado `100`; válido de `1` a `100`. |
| Campos permitidos | `product_id`, `rating`, `revision` |
| Proyección | `_id: 0`, `product_id: 1`, `rating: 1`, `revision: 1` |
| Restricción | `maxTimeMS(5000)`; solo lectura. |

**Sintaxis GraphQL**

```graphql
query ActiveReviews($limit: Int) {
  activeReviews(limit: $limit) {
    product_id
    rating
    revision
  }
}
```

**PowerShell**

```powershell
$body = @{
  query = 'query($limit: Int) { activeReviews(limit: $limit) { product_id rating revision } }'
  variables = @{ limit = 10 }
} | ConvertTo-Json

Invoke-RestMethod `
  -Uri "https://graphql240537.148-113-247-81.sslip.io/graphql" `
  -Method Post `
  -ContentType "application/json" `
  -Body $body
```

**cURL**

```bash
curl.exe -s -X POST "https://graphql240537.148-113-247-81.sslip.io/graphql" \
  -H "Content-Type: application/json" \
  --data-raw '{"query":"query($limit: Int) { activeReviews(limit: $limit) { product_id rating revision } }","variables":{"limit":10}}'
```

**Resultado esperado**

```json
{
  "data": {
    "activeReviews": [
      {
        "product_id": 101,
        "rating": 5,
        "revision": 1
      }
    ]
  }
}
```

La vista devolvió 11 resultados durante la auditoría. El criterio exacto de "activa" está pendiente de confirmar.

**Restricciones de seguridad**

- Solo lectura.
- Proyección cerrada.
- Límite máximo de 100.

---

### 2.6. `shipmentSummary`

| Aspecto | Detalle |
|---|---|
| Propósito | Consultar el resumen de envíos desde `bdn240537_shipment_summary`. |
| Tipo de retorno | `[ShipmentSummary]` |
| Argumentos | `limit: Int` opcional; predeterminado `100`; válido de `1` a `100`. |
| Campos permitidos | `_id` (`String`), `total_shipments` (`Int`) |
| Proyección | `_id: 1`, `total_shipments: 1` |
| Restricción | `maxTimeMS(5000)`; solo lectura. |

**Sintaxis GraphQL**

```graphql
query ShipmentSummary($limit: Int) {
  shipmentSummary(limit: $limit) {
    _id
    total_shipments
  }
}
```

**PowerShell**

```powershell
$body = @{
  query = 'query($limit: Int) { shipmentSummary(limit: $limit) { _id total_shipments } }'
  variables = @{ limit = 10 }
} | ConvertTo-Json

Invoke-RestMethod `
  -Uri "https://graphql240537.148-113-247-81.sslip.io/graphql" `
  -Method Post `
  -ContentType "application/json" `
  -Body $body
```

**cURL**

```bash
curl.exe -s -X POST "https://graphql240537.148-113-247-81.sslip.io/graphql" \
  -H "Content-Type: application/json" \
  --data-raw '{"query":"query($limit: Int) { shipmentSummary(limit: $limit) { _id total_shipments } }","variables":{"limit":10}}'
```

**Resultado esperado**

```json
{
  "data": {
    "shipmentSummary": [
      {
        "_id": "delivered",
        "total_shipments": 13
      }
    ]
  }
}
```

La vista reportó 13 envíos con estado `delivered` y devolvió una sola fila. El valor `_id` del ejemplo es ilustrativo; su significado exacto está pendiente de confirmar.

**Restricciones de seguridad**

- Solo lectura.
- Expone únicamente el agregado y su identificador.
- Límite máximo de 100.

---

### 2.7. `activeAddresses`

| Aspecto | Detalle |
|---|---|
| Propósito | Listar direcciones activas desde `bdn240537_active_addresses`. |
| Tipo de retorno | `[UserAddress]` |
| Argumentos | `limit: Int` opcional; predeterminado `100`; válido de `1` a `100`. |
| Campos permitidos | `country_code`, `kind`, `is_default`, `status` |
| Proyección | `_id: 0` y los cuatro campos permitidos. |
| Restricción | `maxTimeMS(5000)`; solo lectura. |

**Sintaxis GraphQL**

```graphql
query ActiveAddresses($limit: Int) {
  activeAddresses(limit: $limit) {
    country_code
    kind
    is_default
    status
  }
}
```

**PowerShell**

```powershell
$body = @{
  query = 'query($limit: Int) { activeAddresses(limit: $limit) { country_code kind is_default status } }'
  variables = @{ limit = 20 }
} | ConvertTo-Json

Invoke-RestMethod `
  -Uri "https://graphql240537.148-113-247-81.sslip.io/graphql" `
  -Method Post `
  -ContentType "application/json" `
  -Body $body
```

**cURL**

```bash
curl.exe -s -X POST "https://graphql240537.148-113-247-81.sslip.io/graphql" \
  -H "Content-Type: application/json" \
  --data-raw '{"query":"query($limit: Int) { activeAddresses(limit: $limit) { country_code kind is_default status } }","variables":{"limit":20}}'
```

**Resultado esperado**

```json
{
  "data": {
    "activeAddresses": [
      {
        "country_code": "MX",
        "kind": "shipping",
        "is_default": false,
        "status": true
      }
    ]
  }
}
```

La vista devolvió 20 resultados durante la auditoría.

**Restricciones de seguridad**

- Solo lectura.
- No expone nombre, teléfono ni dirección completa.
- Límite máximo de 100.

---

### 2.8. `trackingByOrder`

| Aspecto | Detalle |
|---|---|
| Propósito | Consultar el seguimiento agrupado por orden desde `bdn240537_tracking_by_order`. |
| Tipo de retorno | `[TrackingByOrder]` |
| Argumentos | `limit: Int` opcional; predeterminado `100`; válido de `1` a `100`. |
| Campos permitidos | `total_shipments`, `tracking { fulfillment_type shipment_status return_status replacement_status simulation_only }` |
| Proyección | `_id: 0`, `total_shipments: 1`, y los cinco subcampos de `tracking`. |
| Restricción | `maxTimeMS(5000)`; solo lectura. |

**Sintaxis GraphQL**

```graphql
query TrackingByOrder($limit: Int) {
  trackingByOrder(limit: $limit) {
    total_shipments
    tracking {
      fulfillment_type
      shipment_status
      return_status
      replacement_status
      simulation_only
    }
  }
}
```

**PowerShell**

```powershell
$body = @{
  query = 'query($limit: Int) { trackingByOrder(limit: $limit) { total_shipments tracking { fulfillment_type shipment_status return_status replacement_status simulation_only } } }'
  variables = @{ limit = 10 }
} | ConvertTo-Json

Invoke-RestMethod `
  -Uri "https://graphql240537.148-113-247-81.sslip.io/graphql" `
  -Method Post `
  -ContentType "application/json" `
  -Body $body
```

**cURL**

```bash
curl.exe -s -X POST "https://graphql240537.148-113-247-81.sslip.io/graphql" \
  -H "Content-Type: application/json" \
  --data-raw '{"query":"query($limit: Int) { trackingByOrder(limit: $limit) { total_shipments tracking { fulfillment_type shipment_status return_status replacement_status simulation_only } } }","variables":{"limit":10}}'
```

**Resultado esperado**

```json
{
  "data": {
    "trackingByOrder": [
      {
        "total_shipments": 1,
        "tracking": [
          {
            "fulfillment_type": "delivery",
            "shipment_status": "delivered",
            "return_status": "none",
            "replacement_status": "none",
            "simulation_only": false
          }
        ]
      }
    ]
  }
}
```

La vista devolvió 10 filas agrupadas por orden durante la auditoría.

**Restricciones de seguridad**

- Solo lectura.
- No expone `_id` ni identificadores de orden.
- Límite máximo de 100.

---

## 3. Consultas históricas

Las siguientes consultas continúan disponibles. A diferencia de las consultas nuevas, no aplican proyección ni límite, por lo que deben considerarse de mayor riesgo y candidatas a restricción o retiro.

### 3.1. `mensaje`

| Aspecto | Detalle |
|---|---|
| Propósito | Verificar que la API responde. |
| Tipo de retorno | `String` |
| Argumentos | Ninguno. |
| Campos permitidos | `mensaje` |
| Restricción | Sin acceso a base de datos. |

**Sintaxis**

```graphql
query {
  mensaje
}
```

**PowerShell**

```powershell
$body = @{ query = 'query { mensaje }' } | ConvertTo-Json
Invoke-RestMethod `
  -Uri "https://graphql240537.148-113-247-81.sslip.io/graphql" `
  -Method Post `
  -ContentType "application/json" `
  -Body $body
```

**cURL**

```bash
curl.exe -s -X POST "https://graphql240537.148-113-247-81.sslip.io/graphql" \
  -H "Content-Type: application/json" \
  --data-raw '{"query":"query { mensaje }"}'
```

**Resultado esperado**

```json
{
  "data": {
    "mensaje": "API GraphQL funcionando correctamente"
  }
}
```

**Restricciones de seguridad**

- No accede a la base de datos.
- Es una consulta de diagnóstico.

---

### 3.2. `productos`

| Aspecto | Detalle |
|---|---|
| Propósito | Listar todos los documentos de `tbd_products`. |
| Tipo de retorno | `[Producto]` |
| Argumentos | Ninguno. |
| Campos permitidos | `product_ID`, `name`, `price`, `stock`, `status`, `category_ID` |
| Restricción | Sin límite ni proyección. |

**Sintaxis**

```graphql
query {
  productos {
    product_ID
    name
    price
    stock
    status
    category_ID
  }
}
```

**PowerShell**

```powershell
$body = @{ query = 'query { productos { product_ID name price stock status category_ID } }' } | ConvertTo-Json
Invoke-RestMethod `
  -Uri "https://graphql240537.148-113-247-81.sslip.io/graphql" `
  -Method Post `
  -ContentType "application/json" `
  -Body $body
```

**cURL**

```bash
curl.exe -s -X POST "https://graphql240537.148-113-247-81.sslip.io/graphql" \
  -H "Content-Type: application/json" \
  --data-raw '{"query":"query { productos { product_ID name price stock status category_ID } }"}'
```

**Resultado esperado**

```json
{
  "data": {
    "productos": [
      {
        "product_ID": 1,
        "name": "Producto de ejemplo",
        "price": 100,
        "stock": 10,
        "status": "active",
        "category_ID": 1
      }
    ]
  }
}
```

**Restricciones de seguridad**

- Consulta histórica sin límite.
- Puede devolver toda la colección.
- Se recomienda aplicar proyección y límite, o restringir su acceso.

---

### 3.3. `producto`

| Aspecto | Detalle |
|---|---|
| Propósito | Consultar un producto de `tbd_products` por `product_ID`. |
| Tipo de retorno | `Producto` (puede ser `null`). |
| Argumentos | `product_ID: Int` opcional. |
| Campos permitidos | `product_ID`, `name`, `price`, `stock`, `status`, `category_ID` |
| Restricción | Sin límite; búsqueda por identificador. |

**Sintaxis**

```graphql
query {
  producto(product_ID: 1) {
    product_ID
    name
    price
    stock
    status
    category_ID
  }
}
```

**PowerShell**

```powershell
$body = @{ query = 'query { producto(product_ID: 1) { product_ID name price stock status category_ID } }' } | ConvertTo-Json
Invoke-RestMethod `
  -Uri "https://graphql240537.148-113-247-81.sslip.io/graphql" `
  -Method Post `
  -ContentType "application/json" `
  -Body $body
```

**cURL**

```bash
curl.exe -s -X POST "https://graphql240537.148-113-247-81.sslip.io/graphql" \
  -H "Content-Type: application/json" \
  --data-raw '{"query":"query { producto(product_ID: 1) { product_ID name price stock status category_ID } }"}'
```

**Resultado esperado**

Un objeto `Producto` o `null` si no existe el identificador.

**Restricciones de seguridad**

- Argumento no obligatorio; una consulta sin argumento busca `product_ID: null`.
- Consulta histórica sin proyección.

---

### 3.4. `productosPrueba`

| Aspecto | Detalle |
|---|---|
| Propósito | Listar los productos de la colección de pruebas `graphql_productos_prueba`, ordenados por `product_ID` ascendente. |
| Tipo de retorno | `[Producto]` |
| Argumentos | Ninguno. |
| Campos permitidos | `product_ID`, `name`, `price`, `stock`, `status`, `category_ID` |
| Restricción | Sin límite; ordenamiento ascendente. |

**Sintaxis**

```graphql
query {
  productosPrueba {
    product_ID
    name
    price
    stock
    status
    category_ID
  }
}
```

**PowerShell**

```powershell
$body = @{ query = 'query { productosPrueba { product_ID name price stock status category_ID } }' } | ConvertTo-Json
Invoke-RestMethod `
  -Uri "https://graphql240537.148-113-247-81.sslip.io/graphql" `
  -Method Post `
  -ContentType "application/json" `
  -Body $body
```

**cURL**

```bash
curl.exe -s -X POST "https://graphql240537.148-113-247-81.sslip.io/graphql" \
  -H "Content-Type: application/json" \
  --data-raw '{"query":"query { productosPrueba { product_ID name price stock status category_ID } }"}'
```

**Resultado esperado**

Lista de productos de prueba. La colección puede estar vacía si se eliminaron los registros de las pruebas históricas.

**Restricciones de seguridad**

- Consulta histórica sin límite.
- Solo debe contener datos de prueba.

---

### 3.5. `productoPrueba`

| Aspecto | Detalle |
|---|---|
| Propósito | Consultar un producto de la colección de pruebas por `product_ID`. |
| Tipo de retorno | `Producto` (puede ser `null`). |
| Argumentos | `product_ID: Int!` obligatorio. |
| Campos permitidos | `product_ID`, `name`, `price`, `stock`, `status`, `category_ID` |
| Restricción | Sin límite; búsqueda por identificador obligatorio. |

**Sintaxis**

```graphql
query {
  productoPrueba(product_ID: 1) {
    product_ID
    name
    price
    stock
    status
    category_ID
  }
}
```

**PowerShell**

```powershell
$body = @{ query = 'query { productoPrueba(product_ID: 1) { product_ID name price stock status category_ID } }' } | ConvertTo-Json
Invoke-RestMethod `
  -Uri "https://graphql240537.148-113-247-81.sslip.io/graphql" `
  -Method Post `
  -ContentType "application/json" `
  -Body $body
```

**cURL**

```bash
curl.exe -s -X POST "https://graphql240537.148-113-247-81.sslip.io/graphql" \
  -H "Content-Type: application/json" \
  --data-raw '{"query":"query { productoPrueba(product_ID: 1) { product_ID name price stock status category_ID } }"}'
```

**Resultado esperado**

Un objeto `Producto` o `null` si no existe.

**Restricciones de seguridad**

- `product_ID` es obligatorio.
- Consulta histórica sin proyección.

---

## 4. Mutaciones: estado actual y antecedentes históricos

### 4.1. Estado actual

El esquema se construye únicamente con:

```js
const schema = new GraphQLSchema({
  query: QueryType
});
```

Por ello, las siguientes mutaciones **no están publicadas** en el endpoint actual:

- `crearProductoPrueba`
- `actualizarProductoPrueba`
- `eliminarProductoPrueba`

Aunque el código conserva el tipo `Mutation` y sus resolvers, al no estar asociado al esquema no pueden invocarse mediante GraphQL.

### 4.2. Decisión de seguridad

La deshabilitación de mutaciones públicas reduce la superficie de ataque y evita escrituras no autenticadas sobre MongoDB. Las operaciones de escritura deben realizarse mediante procedimientos administrativos controlados, con usuarios autorizados y validación previa.

### 4.3. Evidencias históricas

Las capturas de operaciones CRUD de GraphQL se conservan como evidencia histórica de las pruebas realizadas en la colección `graphql_productos_prueba`. No deben interpretarse como demostración de que las escrituras públicas estén habilitadas en la versión actual.

Consultar [evidencias.md](./evidencias.md).

---

## 5. Validación de límites y errores

Si se envía un `limit` fuera del rango permitido, la API responde con un error GraphQL:

```json
{
  "errors": [
    {
      "message": "El limite debe estar entre 1 y 100"
    }
  ]
}
```

Si se intenta invocar una mutación no publicada, GraphQL responde con un error de campo desconocido en el tipo `Query`.

---

## 6. Riesgos y recomendaciones

| Riesgo | Recomendación |
|---|---|
| Las consultas históricas no aplican límite ni proyección | Aplicar límites, proyecciones o restringir su acceso |
| El endpoint no implementa autenticación a nivel de aplicación | Añadir autenticación y autorización, o restringir en Nginx |
| Las mutaciones están deshabilitadas, pero el código conserva resolvers | Mantener el esquema sin `Mutation` y revisar el código muerto |
| Los datos agregados pueden revelar información de negocio | Evaluar si los agregados deben ser públicos |
| Dependencia de HTTPS y DNS para la disponibilidad | Monitorear certificados y resolución DNS |

---

## 7. Referencias internas

- [README del proyecto](../README.md)
- [Manual de instalación](../docs/manual.md)
- [Auditoría](../docs/auditoria.md)
- [Esquemas](../mongodb/esquemas.md)
- [evidencias.md](./evidencias.md)
- Código fuente: [`src/server.js`](./src/server.js)
