# API GraphQL

API de consulta construida con Node.js, Express, GraphQL y el driver oficial de MongoDB.

## Contenido

| Documento | Descripción |
|---|---|
| [`consultas.md`](./consultas.md) | Catálogo de consultas, argumentos y ejemplos |
| [`mutaciones.md`](./mutaciones.md) | Estado de las mutaciones definidas y no publicadas |
| [`evidencias.md`](./evidencias.md) | Evidencias históricas del CRUD |

## Ejecución local

```bash
cd graphql
npm install
npm start
```

La API requiere `MONGO_URI` y `MONGO_DB`. En Docker Compose se configuran mediante `GRAPHQL_MONGO_URI` y `MONGO_DB`.

## Endpoints

- Apollo Sandbox y API principal: `/graphql`
- API de compatibilidad: `/graphql?version=1`
- Health: `/health`
- Puerto interno: `4000`

## Esquema

El esquema principal registra `allReviews`, `reviewsByProduct`, `reviewsPaginated` y `userAddresses`. Consulta el [catálogo](consultas.md) para ver los permisos, ejemplos y resultados. Ambos esquemas son de solo lectura.

## Dependencias

- `express`
- `graphql`
- `graphql-http`
- `mongodb`

El archivo `Dockerfile` utiliza `node:22-alpine` y ejecuta la API con el usuario `node`.
