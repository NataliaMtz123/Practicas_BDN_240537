# MongoDB - Base de datos `db_test`

Documentación de la base NoSQL desplegada en MongoDB 7.0.48 dentro del VPS.

## Contenido

| Documento | Descripción |
|---|---|
| [`usuarios_y_roles.md`](./usuarios_y_roles.md) | Usuarios de MongoDB, roles y usuarios web de Nginx |
| [`esquemas.md`](./esquemas.md) | Diccionario de campos, tipos observados y restricciones |
| [`datos.md`](./datos.md) | Conteos, respaldos y estado de los datos |
| [`indices.md`](./indices.md) | Índices verificados en las tres colecciones |
| [`vistas.md`](./vistas.md) | Vistas de solo lectura y resultados |
| [`pruebas_crud.md`](./pruebas_crud.md) | Estado de las pruebas CRUD y evidencias |
| [`init/README.md`](./init/README.md) | Inicialización de colecciones e índices |

## Estado

- Base de datos: `db_test`
- Colecciones: `col_users_adress`, `col_products_reviews`, `col_shipment_tracking` y `col_logs`.
- Documentos funcionales: 30, diez por cada colección de negocio.
- Cinco vistas y `system.views`, con lectura de las definiciones habilitada para la cuenta técnica de Mongo Express.
- Las cuatro colecciones cuentan con validadores e índices. [Auditoría de producción](../auditoria/AUDITORIA_FINAL.md)

Los documentos de esta sección que usan los nombres `user_addresses`, `product_reviews` y `sending_tracking` describen el conjunto histórico. Usa la auditoría final y los scripts versionados como referencia del despliegue actual.
