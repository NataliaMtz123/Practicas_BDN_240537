# Guía de demostración para el docente

Documento de apoyo para una demostración académica del equipo. No contiene contraseñas ni tokens. Las capturas deben obtenerse en vivo y no deben incluir el valor del encabezado `Authorization`.

## URLs

| Servicio | URL | Comprobación |
|---|---|---|
| Swagger UI | https://xicode.site/api240537/docs/ | Abrir la UI y usar **Try it out**. |
| OpenAPI | https://xicode.site/api240537/openapi.json | Confirmar OpenAPI 3.0.3 y rutas reales. |
| REST | https://xicode.site/api240537/api/v1 | Recursos versionados. |
| Health | https://xicode.site/api240537/health | Proceso REST disponible. |
| Readiness | https://xicode.site/api240537/ready | PostgreSQL U3 y MongoDB U3 disponibles. |
| GraphQL U2 | https://xicode.site/graphql/ | API y Apollo Sandbox. [Enlace SSLIP compatible](https://graphql240537.148-113-247-81.sslip.io/graphql). |
| GraphQL U3 | https://xicode.site/api240537/graphql | API y Apollo Sandbox para GQL-01 y GQL-02. |

La evidencia externa anterior verificó `/docs`, `/openapi.json`, `/graphql`, `/health`, `/ready` y catálogo por HTTPS. Repetir las comprobaciones el día de la exposición y anotar fecha, código HTTP y `request_id` nuevo; las respuestas históricas no sustituyen esa ejecución.

## GraphQL en xicode.site

Para **GQL-01**, ejecuta la siguiente consulta en Apollo Sandbox. Usa `{"producto": 9, "pagina": 1}` en U2 y `{"producto": 4244, "pagina": 1}` en U3. Ambos productos devolvieron reseñas en la corrida del 11 de diciembre. Cambia `pagina` a `2` y comprueba que las páginas devuelvan elementos distintos y que el filtro solo devuelva el producto solicitado.

```graphql
query FiltroYPagina($producto: Int!, $pagina: Int!) {
  reviewsByProduct(productId: $producto) { product_id rating }
  reviewsPaginated(page: $pagina, limit: 1) {
    page total
    items { product_id rating }
  }
}
```

Para **GQL-02**, inicia sesión en `/api240537/api/v1/auth/login` con `buyer1@xicode.com` como `identifier` y la contraseña del almacén privado. Usa `buyer2@xicode.com` para la prueba de propiedad y `seller1@xicode.com` para la denegación por rol descrita debajo. En **Headers** de Sandbox U3, añade `Authorization: Bearer <JWT>` y un `X-Request-Id` distinto para cada ejecución. En U2, el ejemplo de alta usa un permiso Bearer U2 que permita escribir sobre el titular. El JWT de U3 se usa únicamente en U3. Consulta las [ocho identidades vigentes](../README.md#cuentas-académicas-de-prueba).

```graphql
mutation AltaSintetica($domicilio: AddressInput!) {
  createAddress(input: $domicilio) { id user_id status }
}
```

```json
{
  "domicilio": {
    "street": "Prueba docente sintetica",
    "exteriorNumber": "1",
    "neighborhood": "Zona Sintetica",
    "city": "Xicotepec",
    "state": "Puebla",
    "postalCode": "73080"
  }
}
```

En U3, repite la mutación sin token y verifica `errors[].extensions.code = UNAUTHENTICATED`. Para probar rol y propiedad, usa un `seller` o un segundo `buyer` y pon en `domicilio.userId` el ID del titular. Espera `FORBIDDEN`. Consulta el ID autorizado desde `GET /api240537/api/v1/users/{id}/nosql-addresses/{addressId}` con la cuenta titular y busca el `request_id` de la mutación en `db_test_u3.col_logs`. El HTTP 200 de GraphQL puede incluir errores de ejecución. La [bitácora del VPS](evidencias/validacion-u3/graphql-xicode-casos-20261211.json) conserva las pruebas automatizadas. Las capturas de [U2](evidencias/validacion-u3/graphql-sandbox-u2-xicode-20261211.png) y [U3](evidencias/validacion-u3/graphql-sandbox-u3-xicode-20261211.png) muestran la consulta de ejemplo ejecutada desde la interfaz.

## Secuencia en Swagger

En cada caso: registrar actor, rol, URL, método, código HTTP, cuerpo de respuesta depurado, `request_id`, consulta de persistencia y evento de auditoría relacionado. Nunca guardar una captura con el JWT visible.

| Orden | Demostración | Solicitud | Resultado que se debe observar | Evidencia |
|---:|---|---|---|---|
| 1 | Disponibilidad | `GET /health`, luego `GET /ready` | HTTP 200; readiness muestra PostgreSQL y MongoDB arriba. | Captura de Swagger y JSON, sin secretos. |
| 2 | Acceso público | `GET /api/v1/products?limit=1` sin autorizar | HTTP 200, paginación y producto sin datos sensibles. | Captura de respuesta y `request_id`. |
| 3 | JWT | `POST /api/v1/auth/login` | Usar una cuenta de prueba autorizada proporcionada al equipo por canal seguro. Verificar `sub`, `role`, `iat`, `exp`; no capturar ni guardar el token. | Captura del código y claims depurados. |
| 4 | Identidad propia | `GET /api/v1/auth/me` con **Authorize** | HTTP 200 y rol actual de PostgreSQL. | Captura de identidad con datos personales ocultos. |
| 5 | Denegación | `GET /api/v1/users?limit=1` como `buyer`/`common`; repetir `PATCH /api/v1/users/{id}` con cambio de rol | HTTP 403 según el recurso; no se altera la cuenta. | Captura de la respuesta de denegación y log `DENIED`. |
| 6 | Propiedad | Consultar un domicilio/recurso de `buyer1` con `buyer2` | Acceso rechazado de acuerdo con la política del endpoint; el recurso no se filtra. | Dos respuestas con IDs de prueba depurados. |
| 7 | Lectura SQL | `GET /api/v1/products?limit=5` o categorías | HTTP 200; límite aplicado y orden estable. | Captura y consulta de persistencia de solo lectura. |
| 8 | Operación NoSQL | `POST /api/v1/users/{id}/nosql-addresses` con domicilio sintético y usuario propio | HTTP 201; el documento usa `source=api` y referencia un usuario U3 existente. | Respuesta, lectura posterior y auditoría. |
| 9 | Detalle híbrido | `GET /api/v1/products/{id}/detail` con producto existente | Producto SQL y reseñas Mongo; consultar `data` y `errors`, no solo HTTP. | Respuesta y correlación de auditoría. |
| 10 | Simulación | `POST /api/v1/simulation/full` como `superadmin` | Primero usar `dryRun:true`; no persiste datos. Para una escritura demostrativa, acordar el tamaño con el equipo y registrar job, conteos antes/después y auditoría. | Parámetros, job ID, request ID y conteos. |
| 11 | Auditoría | `GET /api/v1/logs/requests/{requestId}` con el ID obtenido en un paso anterior | Eventos SQL/NoSQL correlacionados; HTTP 202 debe conservar resultado `PENDING`. | Resumen filtrado y redacción comprobada. |

Ejemplo sintético de previsualización, no una credencial ni una ejecución:

```json
{
  "users": 1,
  "products": 1,
  "orders": 1,
  "addresses": 1,
  "reviews": 1,
  "tracking": 1,
  "seed": 42,
  "batchSize": 5,
  "dryRun": true
}
```

No ejecutar una variante con `dryRun:false` desde Swagger hasta tener una identidad `superadmin` disponible y anotar el impacto esperado. La guía no fija una cantidad mínima; el equipo debe justificar el volumen y comprobar referencias antes/después.

## GraphQL

En el cliente GraphQL de U3, ejecutar primero la consulta pública:

```graphql
query {
  serviceInfo {
    service
    version
    database
    engines
    auth
  }
}
```

Después, con JWT de prueba, ejecutar una lectura autorizada como `reviewsPaginated(page: 1, limit: 5)` y consultar los campos de resumen que exponga el tipo `ReviewPage`. Para una mutación, un comprador de prueba puede ejecutar `createReview` solo sobre un producto existente y bajo su propia identidad. Antes de escribir, comprobar que no exista reseña activa duplicada y obtener autorización del titular de la cuenta. Registrar el JSON `data` y `errors`, persistencia Mongo, lectura REST y auditoría. No usar IDs personales ni fabricar una compra verificada.

## pgAdmin y Mongo Express

Los accesos administrativos no deben publicarse directamente en Internet. Para la demostración, utilizar el acceso restringido que el equipo ya tenga autorizado y comprobar `ecommerce_u3`, `db_test_u3`, las colecciones funcionales y las cinco vistas. Evidencia previa registra `Mongo Express /express/`, `/express/db/db_test_u3` y `/express/db/db_test_u3/col_users_adress` con HTTP 200; repetir con la ruta base correcta, no asumir que `/` debe responder.

No capturar cadenas de conexión, contraseñas ni pantallas de configuración de secretos. Guardar únicamente conteos, nombres de objetos y resultados de consulta no sensibles.

## Pruebas y evidencia académica

Los resultados existentes de 53 IDs corresponden a una ejecución automatizada HTTP y GraphQL documentada en `evidencias/validacion-u3/casos-academicos-ampliado.json`; no se deben describir como ejecutados desde Swagger. La guía del curso pide ejecutar los casos REST desde Swagger contra el VPS y los de GraphQL desde su cliente. Esta sesión no dispone de control de navegador, por lo que esas capturas de interfaz deben producirse durante la demostración y añadirse al índice con método y fecha reales.

## Distribución propuesta para la exposición

Esta división es una propuesta de turnos y no una afirmación sobre contribuciones anteriores:

| Turno propuesto | Tema |
|---|---|
| Yazmin Ariana Esquivel Márquez | Contexto, arquitectura e infraestructura. |
| Cristopher Joseph Escamilla Vargas | Modelo PostgreSQL, migración e integridad. |
| Jorge Olaf García Quiroga | MongoDB, Schemas y referencias entre motores. |
| Uriel Leonardo González Hernández | Swagger, JWT, roles y propiedad. |
| Ingrid Natalia Martínez Carrasco | GraphQL, operación híbrida y auditoría. |
| Yhostin Manuel Ramírez González | Simulación, pruebas, persistencia y cierre documental. |

El equipo puede redistribuir estos turnos antes de la exposición. Las contribuciones reales se describen únicamente con evidencia de commits, registros o trabajo documentado.


## Capturas y ejecucion de los casos oficiales pendientes

Para la exposición, abre [Swagger en xicode.site](https://xicode.site/api240537/docs/) y ejecuta los casos REST con **Try it out**. Para GQL-01 y GQL-02, usa los ejemplos de [GraphQL en xicode.site](#graphql-en-xicodesite). Consulta la [matriz de casos](matrices/Matriz_Casos_Prueba.md) y la [guía de capturas pendientes](evidencias/GUIA_CAPTURAS_PENDIENTES.md) para los casos que aún requieren demostración.

Para cada captura, guardar `EV-<fase>-<ID>-<accion>.png` en la carpeta correspondiente de `evidencias/`, junto con un JSON depurado de respuesta. Registrar fecha/hora local, integrante que realmente la ejecuto, actor/rol, metodo/URL, cuerpo sintetico, status, request ID, lectura de persistencia y evento de auditoria. Ocultar el JWT completo, credenciales, PII y cualquier dato financiero.

### Secuencia minima de ejecucion

1. **AU-01..08:** en `/api/v1/auth/login`, verificar credencial valida e invalida, token ausente/alterado, acceso publico, dos usuarios del mismo rol y denegacion de propiedad/privilegios. Usar cuentas academicas ya autorizadas. La identidad superadmin temporal usada para las pruebas de cierre fue desactivada; si se necesita para la exposicion, el administrador debe provisionar otra temporal por el procedimiento documentado y revocarla al terminar.
2. **SQL-01..10 y NS-01..12:** ejecutar cada fila de la matriz de casos en Swagger contra el VPS; utilizar recursos sinteticos y comprobar lectura posterior y auditoria. No repetir las escrituras que ya tengan evidencia valida.
3. **INT-01..05:** demostrar perfil/producto/pedido hibridos, rechazo de referencia invalida y recuperacion/estado pendiente seg?n el escenario de la matriz.
4. **GQL-01..02:** ejecutar query y mutation desde el cliente GraphQL U3, revisar tanto `data` como `errors`, verificar autorizacion y persistencia cruzada.
5. **SIM-01..05:** el job masivo `66d63d25-efbf-4a93-94e3-f750650e75b7` ya esta acreditado por runner autenticado, no por Swagger. Si se requiere una captura de la UI, usar dry-run sin escritura; no duplicar la carga masiva.
6. **LOG-01..06 y VAL-01..02:** filtrar eventos por request ID de las acciones anteriores, demostrar redaccion y probar validaciones negativas sin cambiar datos historicos.
7. **VPS-01..03:** abrir Swagger por HTTPS, observar health/readiness, GraphQL y los paneles administrativos por su acceso autorizado. La evidencia previa de disponibilidad no sustituye la captura de interfaz solicitada.

La suite anterior acredita 50 casos HTTP/96 solicitudes automatizadas mas tres controles VPS; esos resultados permanecen etiquetados como runner/runtime, no como Try it out. No se debe cambiar su metodo retrospectivamente.

## Anexo: secuencia manual de los 53 casos oficiales

No hay navegador controlable en esta sesion, asi que no se registran capturas como realizadas. URL base REST: https://api240537.148-113-247-81.sslip.io. Para rutas con {id}, obtener primero el ID mediante GET autorizado. /graphql se demuestra en el cliente GraphQL. No fotografiar Authorize ni guardar credenciales/JWT.

| ID | Caso oficial | Ruta/metodo o accion | Rol | Resultado esperado | Cuerpo JSON | Captura |
|---|---|---|---|---|---|---|
| AU-01 | Login válido de las seis identidades autenticadas | `POST /api/v1/auth/login; GET /api/v1/auth/me` | superadmin, admin, seller, buyer, support, common | 200; JWT con sub, role, iat y exp | `LOGIN` | `EV-AU-01.png` |
| AU-02 | Login con contraseña inválida | `POST /api/v1/auth/login` | Cualquiera | 401; evento DENIED/ERROR sin secretos | `LOGIN_INVALIDO` | `EV-AU-02.png` |
| AU-03 | Acceso sin JWT, vencido o adulterado | `GET /api/v1/auth/me sin token, vencido y adulterado` | not_registered | 401; sin modificación de datos | `SIN_CUERPO` | `EV-AU-03.png` |
| AU-04 | Visitante consulta catálogo público | `GET /api/v1/products?page=1&limit=10` | not_registered | 200; solo campos públicos | `SIN_CUERPO` | `EV-AU-04.png` |
| AU-05 | common/buyer intenta modificar roles | `PATCH /api/v1/users/{id}` | common, buyer | 403; sin escalamiento | `ROL_DENEGADO` | `EV-AU-05.png` |
| AU-06 | seller intenta editar producto de otro seller | `PATCH /api/v1/products/{id}` | seller | 403 o 404 documentado; sin cambio | `PRODUCTO_PATCH` | `EV-AU-06.png` |
| AU-07 | support consulta y falla al escribir | `GET /api/v1/users/{id}; PATCH /api/v1/users/{id}` | support | Lectura permitida; escritura 403 | `ROL_DENEGADO` | `EV-AU-07.png` |
| AU-08 | admin y superadmin en operación administrativa | `GET /api/v1/users?limit=1` | admin, superadmin | Permisos acordes a la matriz; sin escalamiento | `SIN_CUERPO` | `EV-AU-08.png` |
| SQL-01 | Crear usuario autorizado | `POST /api/v1/users` | admin | 201; fila y hash seguro | `USUARIO_CREATE` | `EV-SQL-01.png` |
| SQL-02 | Registrar email duplicado | `POST /api/v1/users, repetir correo de SQL-01` | admin | 409; sin duplicados | `USUARIO_DUPLICADO` | `EV-SQL-02.png` |
| SQL-03 | Consultar usuarios con filtros y paginación | `GET /api/v1/users?page=1&limit=10` | admin | 200; datos autorizados y paginados | `SIN_CUERPO` | `EV-SQL-03.png` |
| SQL-04 | Actualizar perfil propio | `PATCH /api/v1/auth/me` | common | 200/204; cambio permitido | `PERFIL_PATCH` | `EV-SQL-04.png` |
| SQL-05 | Baja lógica de usuario autorizado | `DELETE /api/v1/users/{id}` | admin | 200/204; estado conforme a la regla | `SIN_CUERPO` | `EV-SQL-05.png` |
| SQL-06 | Crear producto con vendedor y categoría válidos | `POST /api/v1/products` | seller | 201; vendedor y categoría válidos | `PRODUCTO_CREATE` | `EV-SQL-06.png` |
| SQL-07 | Consultar productos como visitante | `GET /api/v1/products?page=1&limit=10` | not_registered | 200; filtros y paginación | `SIN_CUERPO` | `EV-SQL-07.png` |
| SQL-08 | Actualizar precio/existencia propia | `PATCH /api/v1/products/{id}` | seller | 200/204; cambio persistido | `PRODUCTO_PATCH` | `EV-SQL-08.png` |
| SQL-09 | Producto con precio o referencia inválida | `POST /api/v1/products, precio negativo` | seller | 400/422/409; sin alta | `PRODUCTO_INVALIDO` | `EV-SQL-09.png` |
| SQL-10 | Desactivar producto autorizado | `DELETE /api/v1/products/{id}` | seller/admin | 200/204; integridad preservada | `SIN_CUERPO` | `EV-SQL-10.png` |
| NS-01 | Crear domicilio de usuario válido | `POST /api/v1/users/{userId}/nosql-addresses` | buyer | 201; referencia SQL existente | `ADDRESS_CREATE` | `EV-NS-01.png` |
| NS-02 | Consultar domicilios propios | `GET /api/v1/users/{userId}/nosql-addresses` | buyer | 200; filtros y propiedad | `SIN_CUERPO` | `EV-NS-02.png` |
| NS-03 | Actualizar domicilio propio | `PATCH /api/v1/users/{userId}/nosql-addresses/{addressId}` | buyer | 200/204; antes y después auditados | `ADDRESS_PATCH` | `EV-NS-03.png` |
| NS-04 | Desactivar domicilio | `DELETE /api/v1/users/{userId}/nosql-addresses/{addressId}` | buyer | 200/204; integridad histórica | `SIN_CUERPO` | `EV-NS-04.png` |
| NS-05 | Crear reseña autorizada | `POST /api/v1/products/{productId}/reviews` | buyer | 201; autor y producto válidos | `REVIEW_CREATE` | `EV-NS-05.png` |
| NS-06 | Consultar reseñas de producto | `GET /api/v1/products/{productId}/reviews?page=1&limit=10` | not_registered | 200; filtros y paginación | `SIN_CUERPO` | `EV-NS-06.png` |
| NS-07 | Editar reseña propia | `PATCH /api/v1/products/{productId}/reviews/{reviewId}` | buyer | 200/204; cambios persistidos | `REVIEW_PATCH` | `EV-NS-07.png` |
| NS-08 | Desactivar reseña autorizada | `DELETE /api/v1/products/{productId}/reviews/{reviewId}` | buyer/admin | 200/204; conforme a política | `SIN_CUERPO` | `EV-NS-08.png` |
| NS-09 | Crear seguimiento de pedido válido | `POST /api/v1/orders/{orderId}/tracking` | seller | 201; referencia y estado válidos | `TRACKING_CREATE` | `EV-NS-09.png` |
| NS-10 | Consultar seguimiento autorizado | `GET /api/v1/orders/{orderId}/tracking` | buyer/seller | 200; historial ordenado | `SIN_CUERPO` | `EV-NS-10.png` |
| NS-11 | Registrar evento o actualizar estado | `PATCH /api/v1/orders/{orderId}/tracking/{trackingId}` | seller | 200/201/204; cronología válida | `TRACKING_PATCH` | `EV-NS-11.png` |
| NS-12 | Baja de seguimiento o restricción justificada | `DELETE /api/v1/orders/{orderId}/tracking/{trackingId}` | admin | 200/204 autorizado o 403/405 | `SIN_CUERPO` | `EV-NS-12.png` |
| INT-01 | Perfil SQL + domicilios NoSQL | `GET /api/v1/users/{id}/profile` | buyer | 200; datos propios coherentes | `SIN_CUERPO` | `EV-INT-01.png` |
| INT-02 | Producto SQL + reseñas NoSQL | `GET /api/v1/products/{id}/detail` | not_registered | 200; agregados verificables | `SIN_CUERPO` | `EV-INT-02.png` |
| INT-03 | Pedido + seguimiento híbrido | `POST /api/v1/orders; GET /api/v1/orders/{id}/detail` | buyer/seller | Éxito; referencias y request_id común | `ORDER_CREATE` | `EV-INT-03.png` |
| INT-04 | Documento con ID SQL inexistente | `POST /api/v1/users/999999999/nosql-addresses` | buyer/seller | 4xx; sin documento huérfano | `ADDRESS_CREATE` | `EV-INT-04.png` |
| INT-05 | Fallo controlado y recuperacion | `GET /api/v1/hybrid/operations; POST /api/v1/hybrid/operations/{id}/reconcile con operacion pendiente real` | admin | Error o pendiente explicito; sin duplicados | `SIN_CUERPO` | `EV-INT-05.png` |
| GQL-01 | Query con filtro y paginación | Apollo Sandbox, `reviewsByProduct` y `reviewsPaginated` | not_registered/buyer | Resultado coherente con MongoDB | `Read` en `col_logs` U3 | [Bitácora HTTPS](evidencias/validacion-u3/graphql-xicode-casos-20261211.json) |
| GQL-02 | Mutation autorizada y denegada | Apollo Sandbox U3, `createAddress` | buyer/seller | Persistencia, propiedad y auditoría | `Create` en `col_logs` U3 | [Bitácora HTTPS](evidencias/validacion-u3/graphql-xicode-casos-20261211.json) |
| SIM-01 | Simular usuarios, productos y catálogos | `POST /api/v1/simulation/users y POST /api/v1/simulation/products, dryRun true` | superadmin | Conteos reales; datos válidos | `SIM_DRYRUN` | `EV-SIM-01.png` |
| SIM-02 | Simular pedidos y detalles | `POST /api/v1/simulation/orders, dryRun true` | superadmin | Importes y relaciones coherentes | `SIM_DRYRUN` | `EV-SIM-02.png` |
| SIM-03 | Simular las tres colecciones | `POST /api/v1/simulation/addresses, POST /api/v1/simulation/reviews y POST /api/v1/simulation/shipment-tracking, dryRun true` | superadmin | Referencias SQL válidas | `SIM_DRYRUN` | `EV-SIM-03.png` |
| SIM-04 | Simulación coordinada | `POST /api/v1/simulation/full, dryRun true` | superadmin | Volumen justificado; tiempos y resultados | `SIM_DRYRUN` | `EV-SIM-04.png` |
| SIM-05 | Cantidad inválida o rol no autorizado | `POST /api/v1/simulation/full con cantidad invalida y rol no autorizado` | superadmin / otros | 4xx; sin ejecución indebida | `SIM_INVALID` | `EV-SIM-05.png` |
| LOG-01 | Consultar bitácora SQL por actor y fecha | `GET /api/v1/logs/sql?actor_id={actorId}&from={utc}&to={utc}&limit=20` | admin/support | Eventos SQL coincidentes | `SIN_CUERPO` | `EV-LOG-01.png` |
| LOG-02 | Consultar bitácora NoSQL por operación y rol | `GET /api/v1/logs/nosql?operation=Create&role={role}&limit=20` | admin/support | Eventos NoSQL coincidentes | `SIN_CUERPO` | `EV-LOG-02.png` |
| LOG-03 | Verificar READ, CREATE, UPDATE y DELETE | `GET /api/v1/logs?resource={resource}&limit=20` | admin | Eventos automáticos; antes/después | `SIN_CUERPO` | `EV-LOG-03.png` |
| LOG-04 | Buscar login fallido y acceso denegado | `POST /api/v1/auth/login fallido; GET /api/v1/logs?outcome=DENIED&limit=20` | admin | Evento trazable sin secreto | `LOGIN_INVALIDO` | `EV-LOG-04.png` |
| LOG-05 | Correlacionar escritura híbrida | `GET /api/v1/logs/requests/{requestId}` | admin | Mismo request_id en ambos motores | `SIN_CUERPO` | `EV-LOG-05.png` |
| LOG-06 | Error/fallo parcial y bitácoras restringidas | `GET /api/v1/logs como no autorizado; enlazar evidencia aislada` | admin / no autorizado | Error registrado; acceso indebido denegado | `SIN_CUERPO` | `EV-LOG-06.png` |
| VAL-01 | JSON inválido o campos no permitidos | `POST /api/v1/products con precio negativo/campo desconocido` | Cualquiera | 400/422; sin persistencia | `PRODUCTO_INVALIDO` | `EV-VAL-01.png` |
| VAL-02 | ID inexistente y paginación inválida | `GET /api/v1/products/999999999; GET /api/v1/products?page=-1&limit=999999` | Cualquiera | 404 y 400/422 | `SIN_CUERPO` | `EV-VAL-02.png` |
| VPS-01 | Swagger desde red externa con HTTPS | `GET /docs, /health, /ready con HTTPS` | Docente | HTTPS funcional y respuesta real | `SIN_CUERPO` | `EV-VPS-01.png` |
| VPS-02 | Reiniciar/recrear sin borrar volúmenes | `Usar evidencia existente de persistencia; no reiniciar servicios para la captura` | Equipo | Datos y configuraciones conservados | `SIN_CUERPO` | `EV-VPS-02.png` |
| VPS-03 | Health, GraphQL y administradores web | `GET /health, /ready; query GraphQL; paneles por acceso privado` | Equipo | Servicios disponibles; accesos protegidos | `GRAPHQL_QUERY` | `EV-VPS-03.png` |

### JSON sintetico por operacion

Los IDs indicados se sustituyen por valores enteros que un GET autorizado haya devuelto. No asumir relaciones por coincidencia de IDs. La clave se introduce en privado; nunca capturarla.

```text
LOGIN: {"identifier":"<cuenta academica autorizada>","password":"<introducir en privado>"}
LOGIN_INVALIDO: {"identifier":"no-existe-u3@example.invalid","password":"<valor aleatorio no reutilizable>"}
USUARIO_CREATE: {"email":"demo-u3-20261209@example.invalid","nickname":"demo_u3_20261209","password":"<clave temporal privada>","role":"buyer","given_names":"Usuario","family_names":"Sintetico","country_code":"MX"}
USUARIO_DUPLICADO: repetir el email usado en SQL-01.
PERFIL_PATCH: {"nickname":"buyer_demo_u3"}
ROL_DENEGADO: {"role":"superadmin"}
PRODUCTO_CREATE: {"sku":"SKU-DEMO-U3-20261209-01","name":"Producto sintetico U3","description":"Dato de prueba","current_price":123.45,"current_stock":20}
PRODUCTO_PATCH: {"current_price":124.50,"current_stock":19}
PRODUCTO_INVALIDO: {"sku":"SKU-INVALIDO-U3","name":"Prueba invalida","current_price":-1,"current_stock":1,"campo_no_permitido":"rechazar"}
ADDRESS_CREATE: {"street":"Calle Sintetica","exterior_number":"10","interior_number":null,"neighborhood":"Prueba U3","city":"Xicotepec","state":"Puebla","postal_code":"73080","country":"MX"}
ADDRESS_PATCH: {"street":"Calle Sintetica Actualizada","exterior_number":"11","neighborhood":"Prueba U3","city":"Xicotepec","state":"Puebla","postal_code":"73080","country":"MX"}
REVIEW_CREATE: {"rating":5,"comment":"Resena sintetica U3."}
REVIEW_PATCH: {"rating":4,"comment":"Actualizacion sintetica."}
TRACKING_CREATE: {"carrier":"Demo Carrier","tracking_number":"DEMO-U3-20261209-01","package_no":1,"simulation_only":true,"status":"preparing","events":[{"status":"preparing","description":"Evento sintetico U3","occurred_at":"2026-12-09T12:00:00Z"}]}
TRACKING_PATCH: {"status":"in_transit","events":[{"status":"in_transit","description":"Transito sintetico U3","occurred_at":"2026-12-09T13:00:00Z"}]}
ORDER_CREATE: {"items":[{"product_id":ID_VALIDO_PRODUCTO,"quantity":1}],"shipping_cost":0,"idempotency_key":"demo-u3-order-20261209-001","notes":"Pedido sintetico"}
SIM_DRYRUN: {"users":1,"products":1,"orders":1,"addresses":1,"reviews":1,"tracking":1,"seed":240537,"batchSize":1,"dryRun":true}
SIM_INVALID: {"users":-1,"products":0,"orders":0,"addresses":0,"reviews":0,"tracking":0,"seed":240537,"batchSize":1,"dryRun":true}
GRAPHQL_QUERY: query { reviewsPaginated(page: 1, limit: 5) { items { rating comment } total page limit } }
GRAPHQL_MUTATION: revisar primero el schema desplegado; ejecutar createReview con identidad y producto de prueba reales, sin inventar compra verificada.
```

Por cada captura guardar EV-<ID>.png en la subcarpeta de su fase y un registro depurado: fecha/hora, integrante que realmente ejecuto, actor/rol, URL/metodo, parametros/cuerpo, status, respuesta JSON, request_id, lectura GET de persistencia y evento de auditoria. En denegaciones/validaciones verificar ausencia de escritura. Los casos de lectura usan sin cuerpo.

Carpetas para EV-ID: AU en evidencias/03_autenticacion_roles; SQL en evidencias/04_crud_sql; NS en evidencias/05_crud_nosql; INT en evidencias/06_integracion_hibrida; GQL en evidencias/07_graphql; SIM en evidencias/08_simulacion_masiva; LOG en evidencias/09_auditoria; VAL en evidencias/12_pruebas; VPS en evidencias/11_despliegue.

No repetir en Swagger la simulacion de 1,400. SIM-01..04 se muestran con dryRun:true y se enlazan al job real, indicando que fue generado por runner REST dentro del contenedor. INT-05 usa la evidencia de fallo aislado si no existe un trabajo pendiente real; no detener dependencias compartidas. VPS-02 usa la evidencia previa de persistencia.

Las cuatro identidades superadmin temporales anteriores estan desactivadas y sus JWT revocados. No hay credenciales superadmin vigentes en este archivo. El responsable del equipo debe entregar las identidades autorizadas al docente por canal privado o crear una temporal para la sesion y revocarla al terminar.


## Consulta y mutation GraphQL verificada en schema

Consulta paginada real definida en graphql/src/schema.js:

```graphql
query DemoReviews {
  reviewsPaginated(page: 1, limit: 5) {
    items { id product_id rating comment verified_purchase }
    total page limit totalPages hasNextPage hasPreviousPage
  }
}
```

Mutation definida por el schema; enviar variables con un producto existente. Ejecutar con buyer autorizado y despues como rol no permitido; revisar data y errors:

```graphql
mutation DemoCreateReview($productId: Int!, $rating: Int!, $comment: String!) {
  createReview(productId: $productId, rating: $rating, comment: $comment) {
    id product_id rating comment verified_purchase
  }
}
```
Variables sinteticas: `{"productId": ID_VALIDO_PRODUCTO, "rating": 5, "comment": "Resena sintetica U3"}`. Reemplazar ID_VALIDO_PRODUCTO con un entero obtenido de una consulta previa. No declarar compra verificada sin una compra real en SQL. Verificar luego GET /api/v1/products/{productId}/reviews y GET /api/v1/logs/requests/{requestId} con el request ID de la mutation.

## Exportacion manual del PDF actualizado

1. Abrir `docs/reporte/Reporte_Unidad3_Equipo.html` en Chrome o Edge.
2. Presionar Ctrl+P y seleccionar Guardar como PDF.
3. Usar papel A4, escala y margenes predeterminados, graficos de fondo activados y encabezados/pies del navegador desactivados.
4. Guardar como `Reporte_Unidad3_Equipo.pdf` en la raiz de API; reemplazar el anterior solo despues de revisar la vista previa.
5. Revisar todas las paginas: portada, indice, paginacion, tablas, diagrama, texto y ultima pagina; comprobar que nada este cortado y que el indice corresponda a la paginacion. Actualizar el numero de paginas/hash en ESTADO_IMPLEMENTACION.md e INDICE_EVIDENCIAS.md.

El PDF vigente en la raíz de `API` fue exportado desde la fuente HTML actual el 10 de diciembre de 2026. Contiene 12 páginas y todas se revisaron visualmente. El PDF previo de 14 páginas se conserva en `docs/reporte/Reporte_Unidad3_Equipo_previo-14p.pdf` como versión histórica; no debe sustituir al PDF vigente.
