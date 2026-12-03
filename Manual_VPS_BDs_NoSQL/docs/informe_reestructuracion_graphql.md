# Reestructuración de GraphQL en xicode.site

## Diagnóstico y compatibilidad

GraphQL usa Express 4.22.3, GraphQL 16.15.0, graphql-http 1.23.1 y el driver MongoDB 6.22.0 en Node.js con la imagen base `node:22-alpine`. El proyecto y el contexto Docker del VPS no tenían un `package-lock.json` fuente. Compose publica `127.0.0.1:4000` y Nginx redirige la petición HTTPS a ese puerto. El backend usa `MONGO_URI` y `MONGO_DB=db_test` sobre `natalia-nosql_nosql_net`. PostgreSQL no interviene en sus resolvers.

La introspección anterior mostró 13 campos y ninguna mutación publicada. `userAddresses`, `activeAddresses`, `productReviews`, `activeReviews`, `reviewSummary`, `sendingTracking`, `trackingByOrder` y `shipmentSummary` consultaban colecciones o vistas MongoDB mediante proyecciones con `limit`. `productos` y `producto(product_ID: Int)` consultaban `tbd_products`. `mensaje` era una comprobación de desarrollo. `productosPrueba` y `productoPrueba(product_ID: Int!)` consultaban la colección de pruebas. El código conserva las mutaciones de prueba sin publicarlas.

La documentación histórica usaba los campos anteriores y los logs HTTP registraban tráfico de varios clientes. Los logs de acceso no permiten atribuir un campo GraphQL a un cliente POST. Las 13 consultas, sus argumentos y los tipos `Producto`, `ProductReview`, `UserAddress`, `ReviewSummary`, `SendingTracking`, `TrackingByOrder` y `ShipmentSummary` se conservan con las mismas proyecciones en [el endpoint heredado](https://xicode.site/graphql?version=1). Los clientes que usen operaciones v1 deben añadir `?version=1` a la URL.

## Esquema implementado

| Consulta | Retorno | Origen |
|---|---|---|
| `allReviews` | `[Review]` | `db_test.product_reviews` |
| `reviewsByProduct(productId: Int!)` | `[Review]` | `db_test.product_reviews` |
| `reviewsPaginated(page: Int! = 1, limit: Int! = 10)` | `ReviewPage` | `db_test.product_reviews` |
| `userAddresses(userId: Int!)` | `[Address]` | `db_test.user_addresses` |

La inspección de MongoDB encontró 11 reseñas y 20 domicilios. `product_id` y `user_id` son BSON Int32. Las tres consultas de reseñas proyectan los mismos campos públicos y ordenan por el identificador original. El filtro por producto reutiliza el prefijo del índice `product_id_1_deleted_at_1`. El de domicilios acota por el prefijo `user_id` del índice `user_id_1_kind_1_deleted_at_1`. Un token Bearer aleatorio autoriza exactamente el ID al que está vinculado su digest. El permiso inicial de operación se conserva en archivos privados del VPS. El [catálogo](../graphql/consultas.md) describe las proyecciones, argumentos y resultados.

## Despliegue y pruebas

Los cambios de aplicación están en `graphql/src/server.js`, `graphql/src/public-schema.js`, `docker-compose.yml` y `.env.example`. En el VPS se sincronizaron los dos módulos JavaScript y la variable se añadió únicamente al servicio GraphQL en Compose. Su valor de producción se configuró en el entorno privado del VPS.

Respaldos en `/home/ubuntu/graphql-restructure.k7l0By/`:

- `server.before.js` y `compose.before.yml` para los archivos desplegados.
- `image-before` para el ID de imagen anterior y `containers-before.txt` para el estado previo.

Se ejecutaron `node --check`, introspección GraphQL por HTTP, agregaciones de tipos e inspección de índices MongoDB, `docker inspect`, `nginx -T`, una prueba aislada con `docker run`, y `docker compose build graphql` seguido de `docker compose up -d --no-deps --no-build graphql`. La prueba aislada usó los datos existentes de MongoDB mediante consultas de lectura. Se repitió la misma prueba por HTTPS después de recrear el servicio.

| Prueba HTTPS | Resultado |
|---|---|
| Introspección principal | Cuatro campos exactos y ninguna mutación |
| Reseñas | 11 documentos |
| Filtro por producto con reseña real | Producto 1, una reseña, calificación 5 |
| Paginación | Página 2 de 3, cinco elementos de 11, ambos indicadores verdaderos |
| Domicilios autorizados | Ocho filas del usuario autorizado, con datos personales omitidos del informe |
| Permisos | `UNAUTHENTICATED` sin token y `FORBIDDEN` con token de otro usuario |
| Entradas inválidas | `BAD_USER_INPUT` para identificador o página cero y límite mayor que 100 |
| Resultados vacíos | Filtro sin coincidencias y página 4 devuelven listas vacías |
| Esquema heredado | 13 campos, ejecutadas `mensaje` y `activeReviews` |
| Apollo Sandbox | HTTP sirvió el embed oficial y una `ExampleQuery` válida |
| Cliente HTTP | `POST` JSON con variables y autorización, compatible con Postman |

La consulta GET pública devolvió las 11 reseñas y el CDN oficial de Apollo respondió con HTTP 200. La validación local comprobó el esquema, la colección vacía y la respuesta saneada `DATA_SOURCE_UNAVAILABLE` al provocar un fallo en un adaptador de prueba. Se usaron las dependencias de la imagen desplegada porque el registro npm no pasó la verificación del certificado en Windows. La comprobación de Sandbox cubrió HTML, SDK e introspección. La inspección visual del indicador y de los paneles en un navegador queda descrita en la guía.

GraphQL mantuvo `unless-stopped` y `/health` respondió correctamente. MongoDB respondió a `ping`, Mongo Express devolvió el desafío HTTP 401 esperado, pgAdmin redirigió al login y PostgreSQL devolvió diez usuarios de `ecommerce`. Los cinco contenedores seguían en ejecución. La [guía de evidencias](guia_evidencias_pgadmin_graphql.md) explica cómo capturar el indicador, el esquema y los resultados desde el navegador.

## Recuperación

En el VPS, restaura `server.before.js` como `graphql/src/server.js` y `compose.before.yml` como `docker-compose.yml` en `/home/natalia.martinez/Manual_VPS_BDs_NoSQL`. Restaura la etiqueta `natalia-nosql-graphql` con `docker image tag "$(cat /home/ubuntu/graphql-restructure.k7l0By/image-before)" natalia-nosql-graphql`. Desde el directorio del proyecto ejecuta `docker compose up -d --no-deps --no-build graphql`. Verifica `/health` y repite la introspección del endpoint principal. La configuración inactiva de domicilios se puede retirar de la línea `GRAPHQL_ADDRESS_GRANTS` del entorno privado. Los datos quedan en sus volúmenes actuales.

[Abrir Apollo Sandbox](https://xicode.site/graphql)
