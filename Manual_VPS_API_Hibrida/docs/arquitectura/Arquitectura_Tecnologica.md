# Arquitectura tecnológica ? Unidad 3


**Integrantes del equipo (7A-IDGDS):** Yazmin Ariana Esquivel Márquez (240235), Cristopher Joseph Escamilla Vargas (240687), Jorge Olaf García Quiroga (240508), Uriel Leonardo González Hernández (240463), Ingrid Natalia Martínez Carrasco (240537), Yhostin Manuel Ramírez González (240071).

## Resumen
La solución mantiene la infraestructura de la Unidad 2 y agrega la API híbrida de la Unidad 3. Se usa una red Docker privada (`natalia-nosql_nosql_net`) para conectar servicios sin exponer puertos internos de bases de datos.

## Componentes
- **Nginx/Proxy HTTPS:** terminación TLS y enrutamiento a servicios publicados.
- **API REST (Express):** lógica de negocio, validación, JWT/RBAC, integración SQL/NoSQL, OpenAPI/Swagger.
- **GraphQL (graphql-http):** continuidad U2 para consultas/mutaciones Mongo con control de acceso.
- **PostgreSQL 16 (`u3-postgres`):** base `ecommerce_u3` con 25 tablas originales + 3 técnicas.
- **MongoDB 7 (`mongodb`):** base `db_test` conservada con 4 colecciones y 5 vistas.
- **pgAdmin / Mongo Express:** administración restringida.

## Flujos
1. **REST público:** Cliente ? HTTPS ? Nginx ? API `/products` ? PostgreSQL.
2. **REST autenticado:** Cliente ? API `/auth/login` ? PostgreSQL valida credenciales/hash ? JWT.
3. **Híbrido:** API crea pedido SQL ? outbox `tb_u3_hybrid_operations` ? inserta tracking Mongo ? responde 201/202 según estado.
4. **GraphQL protegido:** Cliente ? GraphQL + JWT ? revalidación actor en PostgreSQL ? consulta Mongo ? auditoría `col_logs`.
5. **Auditoría:** middleware/servicios generan `request_id` ? `tb_logs` y/o `col_logs`.

## Seguridad
- JWT HS256, expiración, issuer/audience, `token_version`.
- RBAC por rol + ownership.
- CORS, Helmet, rate limit, validación Zod estricta.
- Secretos por variables de entorno.
- Sin exposición directa de PostgreSQL/MongoDB.

## Disponibilidad y consistencia
- Healthchecks en contenedores.
- Outbox e idempotencia para operaciones híbridas.
- Reconciliación de operaciones pendientes.
- Transacciones SQL para operaciones críticas.
