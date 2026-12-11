# Guía de capturas pendientes


**Integrantes del equipo (7A-IDGDS):** Yazmin Ariana Esquivel Márquez (240235), Cristopher Joseph Escamilla Vargas (240687), Jorge Olaf García Quiroga (240508), Uriel Leonardo González Hernández (240463), Ingrid Natalia Martínez Carrasco (240537), Yhostin Manuel Ramírez González (240071).

Usar datos sintéticos. Ocultar secretos, JWT completos, contraseñas, tokens y datos personales. No usar las imágenes de `docs/referencias/ejemplo-api/` como evidencia.

| ID caso | Requisito guía | Servicio | Pantalla/comando | Rol | Dato de prueba | Resultado esperado | Dato sensible a ocultar | Archivo sugerido | Carpeta | Qué demuestra |
|---|---|---|---|---|---|---|---|---|---|---|
| AU-01 | Fase C/Auth | Swagger/API | `POST /api/v1/auth/login` con usuario demo | superadmin/admin/seller/buyer/support/common | email demo autorizado | 200 + JWT (claims visibles) | contraseña, token completo | `EV-C-AU01-login-<rol>.png` | 03_autenticacion_roles | Login válido por rol |
| AU-02 | Fase C/Auth | API | `POST /api/v1/auth/login` contraseña inválida | cualquiera | email válido + pass err?nea | 401; no filtra secreto | contraseña | `EV-C-AU02-login-fallido.png` | 03_autenticacion_roles | Rechazo de credenciales |
| AU-03 | Fase C/Auth | API | request sin/expirado/adulterado a endpoint protegido | not_registered | JWT inválido | 401 | token | `EV-C-AU03-jwt-invalido.png` | 03_autenticacion_roles | Protección JWT |
| AU-04 | Fase C | API/Swagger | `GET /api/v1/products?page=1&limit=10` sin auth | not_registered | n/a | 200 catálogo público | n/a | `EV-C-AU04-catalogo-publico.png` | 03_autenticacion_roles | Acceso público mínimo |
| AU-06 | Fase C | API | seller modifica producto ajeno `PATCH /api/v1/products/{id}` | seller | id de otro seller | 403/404 | token | `EV-C-AU06-propiedad-seller.png` | 03_autenticacion_roles | Control de propiedad |
| SQL-01 | Fase D SQL | API/Swagger | `POST /api/v1/users` | admin | usuario sint?tico | 201; hash seguro | password | `EV-D-SQL01-crear-usuario.png` | 04_crud_sql | Alta SQL |
| SQL-03 | Fase D SQL | API | `GET /api/v1/users?page=1&limit=10` | admin | filtros | 200 paginado | tokens | `EV-D-SQL03-listar-usuarios.png` | 04_crud_sql | Consulta paginada |
| SQL-06 | Fase D SQL | API | `POST /api/v1/products` | seller/admin | producto sint?tico | 201 | token | `EV-D-SQL06-crear-producto.png` | 04_crud_sql | Alta producto |
| NS-01 | Fase D NoSQL | API | `POST /api/v1/users/{id}/addresses` | buyer/self | domicilio sint?tico | 201 | datos personales reales | `EV-D-NS01-crear-address.png` | 05_crud_nosql | Alta NoSQL con ref SQL |
| NS-05 | Fase D NoSQL | API | `POST /api/v1/products/{id}/reviews` | buyer | reseña sint?tica | 201 | token | `EV-D-NS05-crear-review.png` | 05_crud_nosql | Rese?a válida |
| NS-09 | Fase D NoSQL | API | `POST /api/v1/orders/{id}/tracking` | seller/admin | tracking | 201 | token | `EV-D-NS09-crear-tracking.png` | 05_crud_nosql | Tracking válido |
| INT-01 | Fase E | API | `GET /api/v1/users/{id}/profile` | buyer/self | id propio | 200 SQL+Mongo | PII | `EV-E-INT01-perfil-hibrido.png` | 06_integracion_hibrida | Integración híbrida |
| INT-03 | Fase E | API | `POST /api/v1/orders` con `Idempotency-Key` | buyer | pedido sint?tico | 201/202 + request_id | token | `EV-E-INT03-pedido-hibrido.png` | 06_integracion_hibrida | Escritura híbrida/idempotencia |
| INT-05 | Fase E | API/terminal | simular Mongo ca?do y crear pedido | admin/buyer | operación híbrida | 202 PENDING o error controlado | token | `EV-E-INT05-fallo-parcial.png` | 06_integracion_hibrida | Fallo parcial controlado |
| GQL-01 | Fase E | GraphQL | query `reviewsByProduct`/paginada | buyer/not_registered | productId existente | 200 datos Mongo | token | `EV-E-GQL01-query.png` | 07_graphql | Consulta GraphQL |
| GQL-02 | Fase E | GraphQL | mutation autorizada y denegada | buyer/seller | input válido | éxito/denegación | token | `EV-E-GQL02-mutation.png` | 07_graphql | Control GraphQL |
| SIM-04 | Fase F | API | `POST /api/v1/simulation/full` | superadmin | lote pequeño | 200/202 job y conteos | token | `EV-F-SIM04-full.png` | 08_simulacion_masiva | Simulación masiva |
| LOG-05 | Fase G | DB/API | `GET /api/v1/logs/requests/{requestId}` | admin | request_id de INT-03 | eventos SQL y NoSQL | ids sensibles | `EV-G-LOG05-correlacion.png` | 09_auditoria | Correlación |
| H-SWAGGER | Fase H | Navegador | abrir `/docs` y ejecutar endpoint | docente/admin | petición GET health/products | Swagger UI funcional | n/a | `EV-H-SWAGGER-ui.png` | 10_swagger | Swagger UI |
| VPS-01 | Fase H | Navegador externo | `https://<dominio>/docs` | docente | URL real | HTTPS válido | IP interna | `EV-H-VPS01-swagger-https.png` | 11_despliegue | HTTPS público |
| VPS-02 | Fase H | SSH | `docker compose up -d --build` y restart | equipo | contenedores U3 | datos conservados | credenciales | `EV-H-VPS02-restart.png` | 11_despliegue | Persistencia |
| VPS-03 | Fase H | Navegador/SSH | `/health`, `/graphql`, admin panels | equipo | URLs | servicios disponibles/protegidos | credenciales | `EV-H-VPS03-health.png` | 11_despliegue | Servicios operativos |

## Comandos base (ajustar a entorno real)
```bash
# Local
npm test
npm run api:dev
# Health
curl http://localhost:3000/health
# Swagger
start http://localhost:3000/docs

# VPS (autorizado)
docker ps
docker compose -f docker-compose.u3.yml ps
curl -k https://<dominio>/health
```
