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
- Colecciones: `user_addresses`, `product_reviews`, `sending_tracking`
- Documentos auditados: 44
- Vistas: 5
- Índices: 9
- Validadores JSON Schema: 3 en modo `strict`

La información marcada como pendiente en [`esquemas.md`](./esquemas.md) no debe considerarse confirmada hasta exportar los validadores y las definiciones completas de las vistas desde el entorno autorizado.
