# API GraphQL

Node.js 22, Express, GraphQL, `graphql-http`, MongoDB Driver y PostgreSQL `pg`. El contenedor opera con el usuario no privilegiado `node`; la instalación de imagen usa `npm ci` y `package-lock.json`.

## Operaciones

- Endpoint principal: `https://xicode.site/graphql`.
- Compatibilidad y seguimiento: `https://xicode.site/graphql?version=1`.
- Health: `/health`.
- `Root → Query`: `allReviews`, `reviewsByProduct`, `reviewsPaginated`, `userAddresses`.
- `Root → Mutation`: nueve operaciones CRUD de domicilio, reseña y seguimiento.
- Apollo Sandbox inicia con `ExampleQuery`.

Consulta [`consultas.md`](./consultas.md) para operaciones completas, variables, headers, roles y resultados de producción. Los grants Bearer se configuran por hash y vencimiento; no guardar tokens reales en el repositorio.

## Variables requeridas

Compose configura `GRAPHQL_MONGO_URI` de solo lectura, `GRAPHQL_WRITE_MONGO_URI` limitado a las tres colecciones de negocio, `GRAPHQL_AUDIT_MONGO_URI` con inserción exclusiva en `col_logs`, `GRAPHQL_POSTGRES_DSN` limitado a columnas de referencias, `GRAPHQL_PRINCIPAL_GRANTS` y `GRAPHQL_TRUSTED_PROXY_IP`. La plantilla [`../.env.example`](../.env.example) solo contiene placeholders.

## Desarrollo local

```bash
npm ci
npm start
```

Se requieren MongoDB, credenciales técnicas separadas y variables de entorno válidas; nunca copiar el `.env` de producción.
