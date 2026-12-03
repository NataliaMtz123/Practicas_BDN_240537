# Arquitectura desplegada

El sistema E-Commerce separa los datos transaccionales SQL de los documentos de reseñas, domicilios y seguimiento. PostgreSQL mantiene el esquema original reducido a cuatro tablas; MongoDB mantiene cuatro colecciones de aplicación y cinco vistas. GraphQL expone consultas y mutaciones autorizadas y consulta PostgreSQL de forma limitada para validar referencias antes de escribir.

```mermaid
flowchart LR
  Browser[Cliente HTTPS] --> Nginx[Nginx y TLS]
  Nginx --> PGAdmin[pgAdmin]
  Nginx --> Express[Mongo Express, solo lectura]
  Nginx --> API[GraphQL y Apollo Sandbox]
  API --> ReadMongo[MongoDB: lectura]
  API --> WriteMongo[MongoDB: escritor limitado]
  API --> Audit[MongoDB: auditoría insert-only]
  API --> SQLReader[PostgreSQL: columnas de referencia]
  ETL[ETL instrumentado] --> PostgreSQL
  ETL --> MongoDB[(MongoDB db_test)]
```

## Contenedores y persistencia

El proyecto Compose `natalia-nosql` contiene `postgres`, `pgadmin`, `mongodb`, `mongo-express` y `graphql`; usa una red bridge dedicada y volúmenes persistentes `postgres_data`, `pgadmin_data` y `mongodb_data`. Los puertos de base de datos y API se enlazan a loopback del VPS. Nginx es un servicio del host y TLS termina allí.

La persistencia se comprobó reiniciando con autorización los cinco servicios de `natalia-nosql`. Los volúmenes `natalia-nosql_postgres_data`, `natalia-nosql_pgadmin_data` y `natalia-nosql_mongodb_data` conservaron sus nombres y los datos y configuraciones persistieron. Véase el [informe comparativo](../auditoria/PRUEBA_PERSISTENCIA_20261203.md).

## Interfaces públicas

- `https://xicode.site/pgadmin/browser/`
- `https://xicode.site/express/db/db_test/`
- `https://xicode.site/graphql`
- `https://xicode.site/graphql?version=1`

Las rutas y consultas GraphQL están descritas en [`../graphql/consultas.md`](../graphql/consultas.md). La cobertura y el límite de auditoría de lecturas/escrituras directas de MongoDB se detallan en [`../README.md`](../README.md#auditoría-y-límites).
