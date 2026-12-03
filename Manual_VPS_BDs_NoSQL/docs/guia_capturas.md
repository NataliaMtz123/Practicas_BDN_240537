# Guía de capturas de evidencias

**Proyecto:** Manual VPS — Bases de Datos NoSQL  
**Estudiante:** Ingrid Natalia Martínez Carrasco — Matrícula 240537  
**Fecha de referencia:** 2 de diciembre de 2026

---

## 1. Reglas generales

1. Capturar únicamente resultados reales del entorno.
2. No generar imágenes simuladas ni modificar la salida de la terminal.
3. Ocultar contraseñas, tokens, cadenas de conexión, correos y datos personales.
4. No capturar el contenido completo del archivo `.env`.
5. No capturar nombres, teléfonos, direcciones ni identificadores personales reales.
6. Usar datos ficticios en ejemplos cuando sea posible.
7. Revisar cada captura antes de incorporarla al repositorio.
8. Guardar las imágenes en la carpeta de evidencias correspondiente.
9. Mantener las capturas históricas 42 a 49 sin alteraciones.
10. Si una evidencia no puede obtenerse sin modificar producción, documentarla como pendiente y no simularla.

### Convención de nombres

```text
NN_Categoria_Descripcion_Breve.png
```

### Estructura de carpetas

```text
evidencias/
├── docker/
├── mongodb/
├── mongo-express/
├── graphql/
├── seguridad/
├── auditoria/
└── respaldos/
```

---

## 2. Evidencias históricas 42 a 49

Si los archivos existen, conservarlos en:

```text
evidencias/graphql/
├── 42_GraphQL_CRUD_Crear_Producto.png
├── 43_GraphQL_CRUD_Consultar_Producto.png
├── 44_GraphQL_CRUD_Actualizar_Producto.png
├── 45_GraphQL_Verificacion_Actualizacion.png
├── 46_GraphQL_CRUD_Eliminar_Producto.png
├── 47_GraphQL_Verificacion_Eliminacion.png
└── 48_GraphQL_Verificacion_Datos_Originales.png

evidencias/docker/
└── 49_Docker_Verificacion_Final_Contenedores.png
```

Estas capturas son evidencia histórica de las pruebas CRUD. No deben regenerarse habilitando mutaciones públicas. Si no están disponibles, documentar la ausencia y no crear imágenes falsas.

---

## 3. Evidencias de Docker

### 50. `50_Docker_Contenedores_Activos.png`

- **Objetivo:** Mostrar los tres contenedores de producción activos.
- **Terminal:** Ubuntu (SSH)
- **Comando exacto:**

  ```bash
  sudo docker ps --filter "name=natalia-nosql" --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}"
  ```

- **Resultado esperado:** Tres contenedores con estado `Up` y puertos publicados en `127.0.0.1`.
- **Debe aparecer:** `natalia-nosql-mongodb-1`, `natalia-nosql-mongo-express-1`, `natalia-nosql-graphql-1`, puertos 27017, 8081 y 4000.
- **Debe ocultarse:** Nada adicional; no incluir otras terminales con credenciales.
- **Sección del manual:** 5.4 y 7.5.

### 51. `51_Docker_Politica_Reinicio.png`

- **Objetivo:** Mostrar la política de reinicio `unless-stopped`.
- **Terminal:** Ubuntu (SSH)
- **Comando exacto:**

  ```bash
  sudo docker inspect --format '{{.Name}} -> {{.HostConfig.RestartPolicy.Name}}' \
    natalia-nosql-mongodb-1 \
    natalia-nosql-mongo-express-1 \
    natalia-nosql-graphql-1
  ```

- **Resultado esperado:** Los tres contenedores muestran `unless-stopped`.
- **Debe aparecer:** Nombres de contenedores y política de reinicio.
- **Debe ocultarse:** Cualquier salida adicional que incluya variables de entorno; usar solo el formato indicado.
- **Sección del manual:** 5.4 y 8.

### 52. `52_Docker_Compose_Servicios.png`

- **Objetivo:** Mostrar el estado de los servicios definidos en Docker Compose.
- **Terminal:** Ubuntu (SSH)
- **Comando exacto:**

  ```bash
  sudo docker compose --project-directory /ruta/al/proyecto ps
  ```

- **Resultado esperado:** Tres servicios en estado `running`.
- **Debe aparecer:** Nombre del proyecto, servicios `mongodb`, `mongo-express`, `graphql`, estado y puertos.
- **Debe ocultarse:** Rutas internas si se consideran sensibles; no mostrar `.env`.
- **Sección del manual:** 7.5 y 8.4.

---

## 4. Evidencias de MongoDB

Para las siguientes capturas, iniciar una sesión interactiva:

```bash
sudo docker exec -it natalia-nosql-mongodb-1 mongosh
```

Dentro de `mongosh`:

```javascript
use admin
db.auth("admin_nosql", passwordPrompt())
```

> La contraseña se escribe en el prompt oculto y no debe aparecer en la captura.

### 53. `53_MongoDB_Colecciones_Conteos.png`

- **Objetivo:** Mostrar los conteos de las tres colecciones.
- **Terminal:** mongosh (contenedor)
- **Comando exacto:**

  ```javascript
  use db_test
  print("user_addresses: " + db.user_addresses.countDocuments({}))
  print("product_reviews: " + db.product_reviews.countDocuments({}))
  print("sending_tracking: " + db.sending_tracking.countDocuments({}))
  print("total: " + (
    db.user_addresses.countDocuments({}) +
    db.product_reviews.countDocuments({}) +
    db.sending_tracking.countDocuments({})
  ))
  ```

- **Resultado esperado:** 20, 11, 13 y 44.
- **Debe aparecer:** Nombres de colecciones y conteos.
- **Debe ocultarse:** Contraseña, cadena de conexión y datos de otros usuarios.
- **Sección del manual:** 11.1.

### 54. `54_MongoDB_Vistas_Conteos.png`

- **Objetivo:** Mostrar las cinco vistas y sus resultados.
- **Terminal:** mongosh (contenedor)
- **Comando exacto:**

  ```javascript
  use db_test
  const vistas = [
    "bdn240537_review_summary",
    "bdn240537_active_reviews",
    "bdn240537_shipment_summary",
    "bdn240537_active_addresses",
    "bdn240537_tracking_by_order"
  ]
  vistas.forEach(v => print(v + ": " + db.getCollection(v).countDocuments({})))
  ```

- **Resultado esperado:** 11, 11, 1, 20 y 10.
- **Debe aparecer:** Nombres de vistas y conteos.
- **Debe ocultarse:** Datos personales; esta consulta solo muestra conteos.
- **Sección del manual:** 11.2.

### 55. `55_MongoDB_Indices_user_addresses.png`

- **Objetivo:** Mostrar los índices de `user_addresses`.
- **Terminal:** mongosh (contenedor)
- **Comando exacto:**

  ```javascript
  use db_test
  db.user_addresses.getIndexes()
  ```

- **Resultado esperado:** `_id_` y `user_id_1_kind_1_deleted_at_1`.
- **Debe aparecer:** Nombres de índices y campos.
- **Debe ocultarse:** Nada adicional.
- **Sección del manual:** 11.3 y 11.6.

### 56. `56_MongoDB_Indices_product_reviews.png`

- **Objetivo:** Mostrar los índices de `product_reviews`.
- **Terminal:** mongosh (contenedor)
- **Comando exacto:**

  ```javascript
  use db_test
  db.product_reviews.getIndexes()
  ```

- **Resultado esperado:** `_id_`, `user_id_1_order_id_1_product_id_1` (único) y `product_id_1_deleted_at_1`.
- **Debe aparecer:** Nombres, campos y propiedad `unique: true`.
- **Debe ocultarse:** Nada adicional.
- **Sección del manual:** 11.3 y 11.6.

### 57. `57_MongoDB_Indices_sending_tracking.png`

- **Objetivo:** Mostrar los índices de `sending_tracking`.
- **Terminal:** mongosh (contenedor)
- **Comando exacto:**

  ```javascript
  use db_test
  db.sending_tracking.getIndexes()
  ```

- **Resultado esperado:** `_id_`, `seller_user_id_1_shipment_status_1`, `postgres_shipment_id_1` (único) y `user_id_1_order_id_1`.
- **Debe aparecer:** Nombres, campos y propiedad `unique: true`.
- **Debe ocultarse:** Nada adicional.
- **Sección del manual:** 11.3 y 11.6.

### 58. `58_MongoDB_Validador_user_addresses.png`

- **Objetivo:** Mostrar que `user_addresses` tiene validador en modo `strict`.
- **Terminal:** mongosh (contenedor)
- **Comando exacto:**

  ```javascript
  use db_test
  db.getCollectionInfos({ name: "user_addresses" })[0].options
  ```

- **Resultado esperado:** `validationLevel: "strict"` y el validador JSON Schema.
- **Debe aparecer:** Nombre de la colección, `validationLevel` y estructura del validador.
- **Debe ocultarse:** Datos personales; esta consulta no los muestra.
- **Sección del manual:** 11.4 y 11.5.

### 59. `59_MongoDB_Validador_product_reviews.png`

- **Objetivo:** Mostrar que `product_reviews` tiene validador en modo `strict`.
- **Terminal:** mongosh (contenedor)
- **Comando exacto:**

  ```javascript
  use db_test
  db.getCollectionInfos({ name: "product_reviews" })[0].options
  ```

- **Resultado esperado:** `validationLevel: "strict"` y el validador JSON Schema.
- **Debe aparecer:** Nombre de la colección, `validationLevel` y estructura del validador.
- **Debe ocultarse:** Datos personales; esta consulta no los muestra.
- **Sección del manual:** 11.4 y 11.5.

### 60. `60_MongoDB_Validador_sending_tracking.png`

- **Objetivo:** Mostrar que `sending_tracking` tiene validador en modo `strict`.
- **Terminal:** mongosh (contenedor)
- **Comando exacto:**

  ```javascript
  use db_test
  db.getCollectionInfos({ name: "sending_tracking" })[0].options
  ```

- **Resultado esperado:** `validationLevel: "strict"` y el validador JSON Schema.
- **Debe aparecer:** Nombre de la colección, `validationLevel` y estructura del validador.
- **Debe ocultarse:** Datos personales; esta consulta no los muestra.
- **Sección del manual:** 11.4 y 11.5.

---

## 5. Evidencias de Mongo Express

### 61. `61_MongoExpress_Acceso_HTTPS.png`

- **Objetivo:** Mostrar el acceso seguro a Mongo Express.
- **Terminal:** Navegador web
- **Comando exacto:** Abrir `https://mongo240537.148-113-247-81.sslip.io/db/db_test/`
- **Resultado esperado:** Interfaz de Mongo Express con candado HTTPS y la base `db_test`.
- **Debe aparecer:** URL HTTPS, candado, nombre de la base y colecciones.
- **Debe ocultarse:** Datos personales de documentos, marcadores del navegador, correo de la cuenta y notificaciones personales.
- **Sección del manual:** 12.6.

### 62. `62_MongoExpress_Redireccion_HTTP.png`

- **Objetivo:** Mostrar la redirección del enlace HTTP original a HTTPS.
- **Terminal:** PowerShell (Windows)
- **Comando exacto:**

  ```powershell
  curl.exe -I http://xicode.site:8081/db/db_test/
  ```

- **Resultado esperado:** Código `301` o `302` con `Location` hacia HTTPS.
- **Debe aparecer:** Código de estado y cabecera `Location`.
- **Debe ocultarse:** Cookies, tokens o cabeceras de autenticación si aparecen.
- **Sección del manual:** 14.5 y 17.1.

### 63. `63_MongoExpress_Solo_Lectura.png`

- **Objetivo:** Mostrar que la interfaz está en modo de solo lectura.
- **Terminal:** Navegador web
- **Comando exacto:** Abrir una colección en `https://mongo240537.148-113-247-81.sslip.io/db/db_test/` y observar los controles deshabilitados.
- **Resultado esperado:** Controles de escritura deshabilitados o indicación de solo lectura.
- **Debe aparecer:** URL, nombre de la colección y estado de solo lectura.
- **Debe ocultarse:** Nombres, teléfonos, direcciones, correos y cualquier dato personal de los documentos.
- **Sección del manual:** 12.3 y 12.8.

---

## 6. Evidencias de GraphQL

### 64. `64_GraphQL_Health.png`

- **Objetivo:** Mostrar la respuesta del endpoint de salud.
- **Terminal:** PowerShell (Windows)
- **Comando exacto:**

  ```powershell
  curl.exe -s https://graphql240537.148-113-247-81.sslip.io/health
  ```

- **Resultado esperado:** `{"status":"ok","servicio":"GraphQL","database":"db_test"}`.
- **Debe aparecer:** Respuesta JSON completa.
- **Debe ocultarse:** Nada adicional.
- **Sección del manual:** 13.7.

### 65. `65_GraphQL_UserAddresses.png`

- **Objetivo:** Mostrar una consulta real de `userAddresses` con límite.
- **Terminal:** PowerShell (Windows)
- **Comando exacto:**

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

- **Resultado esperado:** Lista de hasta cinco direcciones con los cuatro campos permitidos.
- **Debe aparecer:** Consulta y respuesta JSON.
- **Debe ocultarse:** Datos personales; la proyección no incluye nombre, teléfono ni dirección completa.
- **Sección del manual:** 13.10 y graphql/consultas.md 2.1.

### 66. `66_GraphQL_ProductReviews.png`

- **Objetivo:** Mostrar una consulta real de `productReviews`.
- **Terminal:** PowerShell (Windows)
- **Comando exacto:**

  ```powershell
  $body = @{
    query = 'query($limit: Int) { productReviews(limit: $limit) { product_id rating revision } }'
    variables = @{ limit = 5 }
  } | ConvertTo-Json

  Invoke-RestMethod `
    -Uri "https://graphql240537.148-113-247-81.sslip.io/graphql" `
    -Method Post `
    -ContentType "application/json" `
    -Body $body
  ```

- **Resultado esperado:** Lista de reseñas con `product_id`, `rating` y `revision`.
- **Debe aparecer:** Consulta y respuesta JSON.
- **Debe ocultarse:** Comentarios, identificadores de usuario u orden si aparecieran; la proyección no los incluye.
- **Sección del manual:** 13.8 y graphql/consultas.md 2.2.

### 67. `67_GraphQL_ReviewSummary.png`

- **Objetivo:** Mostrar la consulta agregada `reviewSummary`.
- **Terminal:** PowerShell (Windows)
- **Comando exacto:**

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

- **Resultado esperado:** Lista de resúmenes con `_id`, `average_rating` y `total_reviews`.
- **Debe aparecer:** Consulta y respuesta JSON.
- **Debe ocultarse:** Nada adicional; son datos agregados.
- **Sección del manual:** 13.8 y graphql/consultas.md 2.4.

### 68. `68_GraphQL_ShipmentSummary.png`

- **Objetivo:** Mostrar el resumen de envíos con 13 entregados.
- **Terminal:** PowerShell (Windows)
- **Comando exacto:**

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

- **Resultado esperado:** Una fila con `_id` y `total_shipments: 13`.
- **Debe aparecer:** Consulta y respuesta JSON.
- **Debe ocultarse:** Nada adicional.
- **Sección del manual:** 13.8 y graphql/consultas.md 2.6.

### 69. `69_GraphQL_TrackingByOrder.png`

- **Objetivo:** Mostrar el seguimiento agrupado por orden.
- **Terminal:** PowerShell (Windows)
- **Comando exacto:**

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

- **Resultado esperado:** Lista de órdenes con `total_shipments` y arreglo `tracking`.
- **Debe aparecer:** Consulta y respuesta JSON.
- **Debe ocultarse:** Cualquier identificador de orden que apareciera; la proyección no incluye `_id`.
- **Sección del manual:** 13.8 y graphql/consultas.md 2.8.

### 70. `70_GraphQL_Mutacion_Deshabilitada.png`

- **Objetivo:** Demostrar que las mutaciones públicas no están disponibles, sin escribir datos.
- **Terminal:** PowerShell (Windows)
- **Comando exacto:**

  ```powershell
  $body = @{
    query = 'mutation { crearProductoPrueba(product_ID: 999999, name: "prueba", price: 1, stock: 1) { product_ID } }'
  } | ConvertTo-Json

  Invoke-RestMethod `
    -Uri "https://graphql240537.148-113-247-81.sslip.io/graphql" `
    -Method Post `
    -ContentType "application/json" `
    -Body $body
  ```

- **Resultado esperado:** Error GraphQL indicando que la operación o el campo de mutación no está disponible. No se crea ningún documento.
- **Debe aparecer:** Consulta y mensaje de error.
- **Debe ocultarse:** Nada adicional.
- **Sección del manual:** 13.9 y graphql/consultas.md 4.

### 71. `71_GraphQL_Mensaje.png`

- **Objetivo:** Mostrar la consulta histórica de diagnóstico `mensaje`.
- **Terminal:** PowerShell (Windows)
- **Comando exacto:**

  ```powershell
  $body = @{ query = 'query { mensaje }' } | ConvertTo-Json
  Invoke-RestMethod `
    -Uri "https://graphql240537.148-113-247-81.sslip.io/graphql" `
    -Method Post `
    -ContentType "application/json" `
    -Body $body
  ```

- **Resultado esperado:** `{"mensaje":"API GraphQL funcionando correctamente"}`.
- **Debe aparecer:** Consulta y respuesta JSON.
- **Debe ocultarse:** Nada adicional.
- **Sección del manual:** 13.8 y graphql/consultas.md 3.1.

---

## 7. Evidencias de seguridad

### 72. `72_Seguridad_UFW_Estado.png`

- **Objetivo:** Mostrar las reglas del firewall.
- **Terminal:** Ubuntu (SSH)
- **Comando exacto:**

  ```bash
  sudo ufw status verbose
  ```

- **Resultado esperado:** Firewall activo con reglas para 22, 80, 443 y bloqueo de puertos internos.
- **Debe aparecer:** Estado `active`, reglas y direcciones.
- **Debe ocultarse:** IP de administración si se considera sensible.
- **Sección del manual:** 15.

### 73. `73_Seguridad_Nginx_Test.png`

- **Objetivo:** Mostrar que la configuración de Nginx es válida.
- **Terminal:** Ubuntu (SSH)
- **Comando exacto:**

  ```bash
  sudo nginx -t
  ```

- **Resultado esperado:** `syntax is ok` y `test is successful`.
- **Debe aparecer:** Resultado de la validación.
- **Debe ocultarse:** Rutas internas si se consideran sensibles.
- **Sección del manual:** 14.2.

### 74. `74_Seguridad_Certificados.png`

- **Objetivo:** Mostrar los certificados HTTPS emitidos.
- **Terminal:** Ubuntu (SSH)
- **Comando exacto:**

  ```bash
  sudo certbot certificates
  ```

- **Resultado esperado:** Certificados para los subdominios de Mongo Express y GraphQL, con fecha de expiración.
- **Debe aparecer:** Nombres de certificados, dominios y expiración.
- **Debe ocultarse:** Correo de la cuenta, rutas de cuenta y cualquier dato personal.
- **Sección del manual:** 16.4.

### 75. `75_Seguridad_Renovacion_Simulada.png`

- **Objetivo:** Mostrar la simulación de renovación de certificados.
- **Terminal:** Ubuntu (SSH)
- **Comando exacto:**

  ```bash
  sudo certbot renew --dry-run
  ```

- **Resultado esperado:** Simulación exitosa sin errores.
- **Debe aparecer:** Mensaje de éxito de la simulación.
- **Debe ocultarse:** Correo de la cuenta y rutas internas si se consideran sensibles.
- **Sección del manual:** 16.5.

### 76. `76_Seguridad_Puertos_Expuestos.png`

- **Objetivo:** Mostrar que MongoDB, GraphQL y Mongo Express escuchan en `127.0.0.1`.
- **Terminal:** Ubuntu (SSH)
- **Comando exacto:**

  ```bash
  sudo ss -tulpn | grep -E ':(22|80|443|27017|4000|8081)'
  ```

- **Resultado esperado:** 27017, 4000 y 8081 en `127.0.0.1`; 80 y 443 públicos según Nginx.
- **Debe aparecer:** Puertos y direcciones de escucha.
- **Debe ocultarse:** PIDs si se consideran sensibles.
- **Sección del manual:** 15.4.

### 77. `77_Seguridad_HTTPS_Headers.png`

- **Objetivo:** Mostrar la respuesta HTTPS de los servicios publicados.
- **Terminal:** PowerShell (Windows)
- **Comando exacto:**

  ```powershell
  curl.exe -I https://mongo240537.148-113-247-81.sslip.io/db/db_test/
  curl.exe -I https://graphql240537.148-113-247-81.sslip.io/health
  ```

- **Resultado esperado:** Respuestas HTTP 200 o redirección válida con HTTPS.
- **Debe aparecer:** Código de estado y cabeceras principales.
- **Debe ocultarse:** Cookies y cabeceras de autenticación.
- **Sección del manual:** 16.6.

---

## 8. Evidencias de auditoría

Las evidencias de auditoría deben reflejar resultados reales. No recrear la comparación histórica si no se cuenta con el contenedor y los archivos utilizados. Para resultados históricos, capturar el informe [auditoria.md](./auditoria.md).

### 78. `78_Auditoria_Resumen_Informe.png`

- **Objetivo:** Mostrar el resumen de resultados de la auditoría.
- **Terminal:** Visor de Markdown o editor
- **Comando exacto:** Abrir `auditoria.md` y ubicar la sección 1.
- **Resultado esperado:** Tabla de resumen con 44 documentos, 0 diferencias, 9 índices, 5 vistas y 100 % de coincidencia.
- **Debe aparecer:** Tabla completa de resultados.
- **Debe ocultarse:** Nada adicional; el documento no contiene secretos.
- **Sección del manual:** 20.

### 79. `79_Auditoria_Conteos_Produccion.png`

- **Objetivo:** Mostrar los conteos actuales de producción como verificación de solo lectura.
- **Terminal:** mongosh (contenedor)
- **Comando exacto:**

  ```javascript
  use db_test
  print("user_addresses: " + db.user_addresses.countDocuments({}))
  print("product_reviews: " + db.product_reviews.countDocuments({}))
  print("sending_tracking: " + db.sending_tracking.countDocuments({}))
  ```

- **Resultado esperado:** 20, 11 y 13.
- **Debe aparecer:** Nombres y conteos.
- **Debe ocultarse:** Contraseña y datos personales.
- **Sección del manual:** 20.2.

### 80. `80_Auditoria_Vistas_Produccion.png`

- **Objetivo:** Mostrar los conteos actuales de las cinco vistas.
- **Terminal:** mongosh (contenedor)
- **Comando exacto:**

  ```javascript
  use db_test
  const vistas = [
    "bdn240537_review_summary",
    "bdn240537_active_reviews",
    "bdn240537_shipment_summary",
    "bdn240537_active_addresses",
    "bdn240537_tracking_by_order"
  ]
  vistas.forEach(v => print(v + ": " + db.getCollection(v).countDocuments({})))
  ```

- **Resultado esperado:** 11, 11, 1, 20 y 10.
- **Debe aparecer:** Nombres y conteos.
- **Debe ocultarse:** Datos personales; la consulta solo muestra conteos.
- **Sección del manual:** 20.2.

---

## 9. Evidencias de respaldos

### 81. `81_Respaldos_Listado_Permisos.png`

- **Objetivo:** Mostrar los respaldos y sus permisos.
- **Terminal:** Ubuntu (SSH)
- **Comando exacto:**

  ```bash
  ls -l /home/ubuntu/backups_db/
  ```

- **Resultado esperado:** Dos archivos `.archive` con permisos `-rw-------` y tamaños aproximados de 47 KB y 60 KB.
- **Debe aparecer:** Nombres, tamaños y permisos.
- **Debe ocultarse:** Rutas de otros archivos si se consideran sensibles.
- **Sección del manual:** 18.2.

### 82. `82_Respaldos_SHA256.png`

- **Objetivo:** Mostrar la huella SHA256 del respaldo final.
- **Terminal:** Ubuntu (SSH)
- **Comando exacto:**

  ```bash
  sha256sum /home/ubuntu/backups_db/BDN-Mongo-db_test-FINAL-2026-12-02.archive
  ```

- **Resultado esperado:** `f8c583c592a9535769ba120012e43bd96b7f07fa8d668e60eb54bd6f0bd774de`.
- **Debe aparecer:** Nombre del archivo y huella.
- **Debe ocultarse:** Nada adicional.
- **Sección del manual:** 18.4.

### 83. `83_Respaldos_Restauracion_Conteos.png`

- **Objetivo:** Mostrar la restauración en un entorno aislado y los conteos recuperados.
- **Terminal:** Ubuntu (SSH)
- **Comando exacto:** Crear un contenedor temporal y restaurar según [respaldos.md](./respaldos.md), luego:

  ```bash
  docker exec -it mongo-audit-temp mongosh db_test_restauracion --eval '
    print("user_addresses: " + db.user_addresses.countDocuments({}));
    print("product_reviews: " + db.product_reviews.countDocuments({}));
    print("sending_tracking: " + db.sending_tracking.countDocuments({}));
  '
  ```

- **Resultado esperado:** 20, 11 y 13.
- **Debe aparecer:** Nombre de la base restaurada y conteos.
- **Debe ocultarse:** Contraseñas y datos personales.
- **Sección del manual:** 19.4.

### 84. `84_Respaldos_Vistas_Restauradas.png`

- **Objetivo:** Mostrar las cinco vistas recuperadas.
- **Terminal:** Ubuntu (SSH)
- **Comando exacto:**

  ```bash
  docker exec -it mongo-audit-temp mongosh db_test_restauracion --eval '
    db.getCollectionInfos()
      .filter(c => c.type === "view")
      .forEach(c => print(c.name))
  '
  ```

- **Resultado esperado:** Las cinco vistas.
- **Debe aparecer:** Nombres de vistas.
- **Debe ocultarse:** Nada adicional.
- **Sección del manual:** 19.5.

### 85. `85_Respaldos_Contenedor_Temporal_Eliminado.png`

- **Objetivo:** Mostrar la eliminación del contenedor y volumen temporal.
- **Terminal:** Ubuntu (SSH)
- **Comando exacto:**

  ```bash
  docker ps -a --filter "name=mongo-audit-temp"
  docker volume ls --filter "name=mongo_audit_tmp"
  ```

- **Resultado esperado:** Sin contenedor ni volumen temporal.
- **Debe aparecer:** Salida vacía o mensaje de no encontrado.
- **Debe ocultarse:** Nada adicional.
- **Sección del manual:** 19.7 y respaldos.md 11.

---

## 10. Lista de verificación de evidencias

- [ ] 50 a 52: Docker.
- [ ] 53 a 60: MongoDB.
- [ ] 61 a 63: Mongo Express.
- [ ] 64 a 71: GraphQL.
- [ ] 72 a 77: Seguridad.
- [ ] 78 a 80: Auditoría.
- [ ] 81 a 85: Respaldos.
- [ ] 42 a 49: evidencias históricas conservadas o documentadas como no disponibles.
- [ ] Ninguna captura contiene contraseñas, tokens, cadenas de conexión o datos personales.
- [ ] Todos los archivos están en la carpeta correspondiente.
- [ ] Los nombres coinciden con la convención.
