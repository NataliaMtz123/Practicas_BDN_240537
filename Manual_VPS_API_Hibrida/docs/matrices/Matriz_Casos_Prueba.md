# Ejecución académica de Unidad III

8 de diciembre de 2026 UTC. **53 casos ejecutados**. Los 50 casos HTTP contienen 96 solicitudes con el resultado esperado y tres casos adicionales se validaron en el VPS.

Los casos de negocio emplearon identidades académicas independientes y registros de prueba. La [bitácora HTTP](../evidencias/validacion-u3/casos-academicos-ampliado.json) contiene actor, método, ruta, fecha, HTTP esperado y real e identificador de solicitud. Los flujos que crean o modifican datos incorporan consultas posteriores para comprobar persistencia.

| ID | Caso | HTTP observado o método | Resultado |
|---|---|---|---|
| AU-01 | Login válido de las seis identidades autenticadas | 200 | Verificado |
| AU-02 | Login con contraseña inválida | 401 | Verificado |
| AU-03 | Acceso sin JWT, vencido o adulterado | 401 | Verificado |
| AU-04 | Visitante consulta catálogo público | 200 | Verificado |
| AU-05 | common/buyer intenta modificar roles | 403 | Verificado |
| AU-06 | seller intenta editar producto de otro seller | 404 | Verificado |
| AU-07 | support consulta y falla al escribir | 200 / 403 | Verificado |
| AU-08 | admin y superadmin en operación administrativa | 200 | Verificado |
| SQL-01 | Crear usuario autorizado | 200 / 201 | Verificado |
| SQL-02 | Registrar email duplicado | 409 | Verificado |
| SQL-03 | Consultar usuarios con filtros y paginación | 200 | Verificado |
| SQL-04 | Actualizar perfil propio | 200 / 422 | Verificado |
| SQL-05 | Baja lógica de usuario autorizado | 200 | Verificado |
| SQL-06 | Crear producto con vendedor y categoría válidos | 200 / 201 | Verificado |
| SQL-07 | Consultar productos como visitante | 200 | Verificado |
| SQL-08 | Actualizar precio/existencia propia | 200 | Verificado |
| SQL-09 | Producto con precio o referencia inválida | 422 | Verificado |
| SQL-10 | Desactivar producto autorizado | 200 | Verificado |
| NS-01 | Crear domicilio de usuario válido | 201 | Verificado |
| NS-02 | Consultar domicilios propios | 200 / 403 | Verificado |
| NS-03 | Actualizar domicilio propio | 200 | Verificado |
| NS-04 | Desactivar domicilio | 200 | Verificado |
| NS-05 | Crear reseña autorizada | 201 | Verificado |
| NS-06 | Consultar reseñas de producto | 200 | Verificado |
| NS-07 | Editar reseña propia | 200 | Verificado |
| NS-08 | Desactivar reseña autorizada | 200 / 404 | Verificado |
| NS-09 | Crear seguimiento de pedido válido | 200 / 201 / 202 / 409 | Verificado |
| NS-10 | Consultar seguimiento autorizado | 200 / 403 | Verificado |
| NS-11 | Registrar evento o actualizar estado | 200 | Verificado |
| NS-12 | Baja de seguimiento o restricción justificada | 403 | Verificado |
| INT-01 | Perfil SQL + domicilios NoSQL | 200 | Verificado |
| INT-02 | Producto SQL + reseñas NoSQL | 200 | Verificado |
| INT-03 | Pedido + seguimiento híbrido | 200 / 201 | Verificado |
| INT-04 | Documento con ID SQL inexistente | 404 | Verificado |
| INT-05 | Fallo controlado y recuperación | 200 / 202 | Verificado |
| GQL-01 | Query con filtro, vista o paginación | 200 | Verificado |
| GQL-02 | Mutation autorizada y denegada | 200 | Verificado |
| SIM-01 | Simular usuarios, productos y catálogos | 200 | Verificado |
| SIM-02 | Simular pedidos y detalles | 200 | Verificado |
| SIM-03 | Simular las tres colecciones | 200 | Verificado |
| SIM-04 | Simulación coordinada | 200 | Verificado |
| SIM-05 | Cantidad inválida o rol no autorizado | 403 / 422 | Verificado |
| LOG-01 | Consultar bitácora SQL por actor y fecha | 200 | Verificado |
| LOG-02 | Consultar bitácora NoSQL por operación y rol | 200 | Verificado |
| LOG-03 | Verificar READ, CREATE, UPDATE y DELETE | 200 | Verificado |
| LOG-04 | Buscar login fallido y acceso denegado | 200 | Verificado |
| LOG-05 | Correlacionar escritura híbrida | 200 | Verificado |
| LOG-06 | Error/fallo parcial y bitácoras restringidas | 200 / 403 | Verificado |
| VAL-01 | JSON inválido o campos no permitidos | 400 / 422 | Verificado |
| VAL-02 | ID inexistente y paginación inválida | 404 / 422 | Verificado |
| VPS-01 | Swagger desde red externa con HTTPS | [Cliente HTTPS externo](../evidencias/validacion-u3/https-cliente-externo.json) | Verificado |
| VPS-02 | Reiniciar/recrear sin borrar volúmenes | [Reinicio y continuidad U2](../evidencias/validacion-u3/vps-u3-verificado.txt) | Verificado |
| VPS-03 | Health, GraphQL y administradores web | [Herramientas administrativas](../evidencias/validacion-u3/vps-administracion.txt) | Verificado |

## Comprobaciones complementarias

- AU-03 [incluye expiración y revocación del JWT](../evidencias/validacion-u3/auth-vida-token.txt).
- GQL-01 [consulta la vista pública](../evidencias/validacion-u3/graphql-vista.txt) y GQL-02 se complementa con [el fallo SQL aislado](../evidencias/validacion-u3/graphql-pg-aislado.txt).
- LOG-03 [comprobó los cuatro verbos en PostgreSQL y estados antes/después de cambios MongoDB](../evidencias/validacion-u3/auditoria-cuatro-operaciones.txt).
- INT-05 [activó una instancia REST aislada con dependencia MongoDB degradada](../evidencias/validacion-u3/aislamiento-readiness.json).

## Catálogo previo de precondiciones y casos adicionales

Los estados de la sección siguiente pertenecen al documento preliminar. La tabla de ejecución de esta página refleja los resultados comprobados.

# Matriz de casos de prueba (53 PDF + adicionales)


**Integrantes del equipo (7A-IDGDS):** Yazmin Ariana Esquivel Márquez (240235), Cristopher Joseph Escamilla Vargas (240687), Jorge Olaf García Quiroga (240508), Uriel Leonardo González Hernández (240463), Ingrid Natalia Martínez Carrasco (240537), Yhostin Manuel Ramírez González (240071).

Fuente de catálogo: `tests/test_cases.js` (53 casos base AU/SQL/NS/INT/GQL/SIM/LOG/VAL/VPS). Las 144 pruebas automatizadas locales validan contrato/lógica/seguridad estática; **no** sustituyen ejecución integral en motores/VPS.

## Resumen
| Tipo | Cantidad | Estado |
|---|---:|---|
| Pruebas automatizadas locales (suite) | 144 | Aprobadas (0 fallidas, 3561 ms) |
| Casos PDF base | 53 | Catalogados; ejecución real pendiente por entorno |
| Casos adicionales sugeridos | 12 | Catalogados para cubrir 25 tablas/endpoints críticos |

## Casos PDF (53)

| ID | área | Título | Tipo de prueba | Estado actual | Evidencia esperada |
|---|---|---|---|---|---|
| AU-01 | Autenticación | Login válido de las seis identidades autenticadas | hybrid (01_auth + runtime/login) | Parcial local / requiere motores | Captura/JSON/log según `../evidencias/GUIA_CAPTURAS_PENDIENTES.md` |
| AU-02 | Autenticación | Login con contraseña inválida | hybrid (01_auth + runtime/login) | Parcial local / requiere motores | Captura/JSON/log según `../evidencias/GUIA_CAPTURAS_PENDIENTES.md` |
| AU-03 | Autenticación | Acceso sin JWT, vencido o adulterado | automated (09_http_smoke) | Automatizada local (parcial) | Captura/JSON/log según `../evidencias/GUIA_CAPTURAS_PENDIENTES.md` |
| AU-04 | Autenticación | Visitante consulta catálogo público | runtime (runtime/http_cases) | Pendiente runtime/VPS | Captura/JSON/log según `../evidencias/GUIA_CAPTURAS_PENDIENTES.md` |
| AU-05 | Autenticación | common/buyer intenta modificar roles | automated (02_validators + 03_rbac) | Automatizada local (parcial) | Captura/JSON/log según `../evidencias/GUIA_CAPTURAS_PENDIENTES.md` |
| AU-06 | Autenticación | seller intenta editar producto de otro seller | automated (03_rbac + 04_openapi) | Automatizada local (parcial) | Captura/JSON/log según `../evidencias/GUIA_CAPTURAS_PENDIENTES.md` |
| AU-07 | Autenticación | support consulta y falla al escribir | automated (03_rbac) | Automatizada local (parcial) | Captura/JSON/log según `../evidencias/GUIA_CAPTURAS_PENDIENTES.md` |
| AU-08 | Autenticación | admin y superadmin en operación administrativa | automated (03_rbac) | Automatizada local (parcial) | Captura/JSON/log según `../evidencias/GUIA_CAPTURAS_PENDIENTES.md` |
| SQL-01 | SQL | Crear usuario autorizado | hybrid (02_validators + 04_openapi) | Parcial local / requiere motores | Captura/JSON/log según `../evidencias/GUIA_CAPTURAS_PENDIENTES.md` |
| SQL-02 | SQL | Registrar email duplicado | hybrid (04_openapi + 05_sql_artifacts) | Parcial local / requiere motores | Captura/JSON/log según `../evidencias/GUIA_CAPTURAS_PENDIENTES.md` |
| SQL-03 | SQL | Consultar usuarios con filtros y paginación | hybrid (04_openapi + 05_sql_artifacts) | Parcial local / requiere motores | Captura/JSON/log según `../evidencias/GUIA_CAPTURAS_PENDIENTES.md` |
| SQL-05 | SQL | Baja lógica de usuario autorizado | hybrid (04_openapi + 05_sql_artifacts) | Parcial local / requiere motores | Captura/JSON/log según `../evidencias/GUIA_CAPTURAS_PENDIENTES.md` |
| SQL-06 | SQL | Crear producto con vendedor y categoría válidos | hybrid (02_validators + 05_sql_artifacts) | Parcial local / requiere motores | Captura/JSON/log según `../evidencias/GUIA_CAPTURAS_PENDIENTES.md` |
| SQL-07 | SQL | Consultar productos como visitante | hybrid (04_openapi) | Parcial local / requiere motores | Captura/JSON/log según `../evidencias/GUIA_CAPTURAS_PENDIENTES.md` |
| SQL-09 | SQL | Producto con precio o referencia inválida | automated (02_validators) | Automatizada local (parcial) | Captura/JSON/log según `../evidencias/GUIA_CAPTURAS_PENDIENTES.md` |
| SQL-10 | SQL | Desactivar producto autorizado | hybrid (04_openapi + 05_sql_artifacts) | Parcial local / requiere motores | Captura/JSON/log según `../evidencias/GUIA_CAPTURAS_PENDIENTES.md` |
| NS-03 | NoSQL | Actualizar domicilio propio | hybrid (06_mongo_artifacts) | Parcial local / requiere motores | Captura/JSON/log según `../evidencias/GUIA_CAPTURAS_PENDIENTES.md` |
| NS-04 | NoSQL | Desactivar domicilio | hybrid (06_mongo_artifacts + 04_openapi) | Parcial local / requiere motores | Captura/JSON/log según `../evidencias/GUIA_CAPTURAS_PENDIENTES.md` |
| NS-05 | NoSQL | Crear reseña autorizada | hybrid (02_validators + 06_mongo_artifacts) | Parcial local / requiere motores | Captura/JSON/log según `../evidencias/GUIA_CAPTURAS_PENDIENTES.md` |
| NS-06 | NoSQL | Consultar reseñas de producto | hybrid (06_mongo_artifacts + 04_openapi) | Parcial local / requiere motores | Captura/JSON/log según `../evidencias/GUIA_CAPTURAS_PENDIENTES.md` |
| NS-07 | NoSQL | Editar reseña propia | hybrid (03_rbac + 06_mongo_artifacts) | Parcial local / requiere motores | Captura/JSON/log según `../evidencias/GUIA_CAPTURAS_PENDIENTES.md` |
| NS-08 | NoSQL | Desactivar reseña autorizada | hybrid (03_rbac + 06_mongo_artifacts) | Parcial local / requiere motores | Captura/JSON/log según `../evidencias/GUIA_CAPTURAS_PENDIENTES.md` |
| NS-09 | NoSQL | Crear seguimiento de pedido válido | hybrid (02_validators + 06_mongo_artifacts) | Parcial local / requiere motores | Captura/JSON/log según `../evidencias/GUIA_CAPTURAS_PENDIENTES.md` |
| NS-10 | NoSQL | Consultar seguimiento autorizado | hybrid (03_rbac + 05_sql_artifacts) | Parcial local / requiere motores | Captura/JSON/log según `../evidencias/GUIA_CAPTURAS_PENDIENTES.md` |
| NS-11 | NoSQL | Registrar evento o actualizar estado | hybrid (02_validators + 06_mongo_artifacts) | Parcial local / requiere motores | Captura/JSON/log según `../evidencias/GUIA_CAPTURAS_PENDIENTES.md` |
| NS-12 | NoSQL | Baja de seguimiento o restricción justificada | hybrid (03_rbac) | Parcial local / requiere motores | Captura/JSON/log según `../evidencias/GUIA_CAPTURAS_PENDIENTES.md` |
| INT-03 | Integración | Pedido + seguimiento híbrido | hybrid (05_sql_artifacts + 08_graphql) | Parcial local / requiere motores | Captura/JSON/log según `../evidencias/GUIA_CAPTURAS_PENDIENTES.md` |
| INT-04 | Integración | Documento con ID SQL inexistente | hybrid (02_validators + 06_mongo_artifacts) | Parcial local / requiere motores | Captura/JSON/log según `../evidencias/GUIA_CAPTURAS_PENDIENTES.md` |
| INT-05 | Integración | Fallo controlado y recuperación | hybrid (04_openapi + 08_graphql) | Parcial local / requiere motores | Captura/JSON/log según `../evidencias/GUIA_CAPTURAS_PENDIENTES.md` |
| GQL-01 | GraphQL | Query con filtro, vista o paginación | hybrid (08_graphql) | Verificado por HTTPS en U2 y U3 | [Paginación y filtro contra MongoDB](../evidencias/validacion-u3/graphql-xicode-casos-20261211.json) |
| GQL-02 | GraphQL | Mutation autorizada y denegada | hybrid (08_graphql) | Verificado por HTTPS en U3 | [JWT, rol, propiedad, persistencia, REST y auditoría](../evidencias/validacion-u3/graphql-xicode-casos-20261211.json) |
| SIM-01 | Simulación | Simular usuarios, productos y catálogos | hybrid (07_simulation + 04_openapi) | Parcial local / requiere motores | Captura/JSON/log según `../evidencias/GUIA_CAPTURAS_PENDIENTES.md` |
| SIM-02 | Simulación | Simular pedidos y detalles | hybrid (07_simulation) | Parcial local / requiere motores | Captura/JSON/log según `../evidencias/GUIA_CAPTURAS_PENDIENTES.md` |
| SIM-03 | Simulación | Simular las tres colecciones | hybrid (07_simulation + 06_mongo_artifacts) | Parcial local / requiere motores | Captura/JSON/log según `../evidencias/GUIA_CAPTURAS_PENDIENTES.md` |
| SIM-04 | Simulación | Simulación coordinada | hybrid (07_simulation + 04_openapi) | Parcial local / requiere motores | Captura/JSON/log según `../evidencias/GUIA_CAPTURAS_PENDIENTES.md` |
| SIM-05 | Simulación | Cantidad inválida o rol no autorizado | automated (02_validators + 03_rbac + 07_simulation) | Automatizada local (parcial) | Captura/JSON/log según `../evidencias/GUIA_CAPTURAS_PENDIENTES.md` |
| LOG-01 | Auditoría | Consultar bitácora SQL por actor y fecha | hybrid (04_openapi + 05_sql_artifacts) | Parcial local / requiere motores | Captura/JSON/log según `../evidencias/GUIA_CAPTURAS_PENDIENTES.md` |
| LOG-02 | Auditoría | Consultar bitácora NoSQL por operación y rol | hybrid (06_mongo_artifacts + 04_openapi) | Parcial local / requiere motores | Captura/JSON/log según `../evidencias/GUIA_CAPTURAS_PENDIENTES.md` |
| LOG-03 | Auditoría | Verificar READ, CREATE, UPDATE y DELETE | hybrid (05_sql_artifacts + 06_mongo_artifacts) | Parcial local / requiere motores | Captura/JSON/log según `../evidencias/GUIA_CAPTURAS_PENDIENTES.md` |
| LOG-04 | Auditoría | Buscar login fallido y acceso denegado | hybrid (01_auth + 05_sql_artifacts) | Parcial local / requiere motores | Captura/JSON/log según `../evidencias/GUIA_CAPTURAS_PENDIENTES.md` |
| LOG-05 | Auditoría | Correlacionar escritura híbrida | hybrid (05_sql_artifacts + 06_mongo_artifacts) | Parcial local / requiere motores | Captura/JSON/log según `../evidencias/GUIA_CAPTURAS_PENDIENTES.md` |
| LOG-06 | Auditoría | Error/fallo parcial y bitácoras restringidas | hybrid (03_rbac + 04_openapi) | Parcial local / requiere motores | Captura/JSON/log según `../evidencias/GUIA_CAPTURAS_PENDIENTES.md` |
| VAL-01 | Validación | JSON inválido o campos no permitidos | automated (02_validators + 09_http_smoke) | Automatizada local (parcial) | Captura/JSON/log según `../evidencias/GUIA_CAPTURAS_PENDIENTES.md` |
| VAL-02 | Validación | ID inexistente y paginación inválida | automated (02_validators + 04_openapi) | Automatizada local (parcial) | Captura/JSON/log según `../evidencias/GUIA_CAPTURAS_PENDIENTES.md` |
| VPS-01 | VPS | Swagger desde red externa con HTTPS | runtime (runtime/vps_checklist) | Pendiente runtime/VPS | Captura/JSON/log según `../evidencias/GUIA_CAPTURAS_PENDIENTES.md` |
| VPS-02 | VPS | Reiniciar/recrear sin borrar volúmenes | runtime (runtime/vps_checklist) | Pendiente runtime/VPS | Captura/JSON/log según `../evidencias/GUIA_CAPTURAS_PENDIENTES.md` |
| VPS-03 | VPS | Health, GraphQL y administradores web | runtime (runtime/vps_checklist) | Pendiente runtime/VPS | Captura/JSON/log según `../evidencias/GUIA_CAPTURAS_PENDIENTES.md` |

## Casos adicionales (cobertura de 25 tablas/negocio)

| ID | Entidad/tabla | Caso | Esperado | Estado |
|---|---|---|---|---|
| AD-01 | `tb_people` | Crear/actualizar persona con datos válidos | 201/200; sin PII en logs | Pendiente runtime |
| AD-02 | `tbc_payment_methods_types` | Listar tipos de m?todo de pago | 200 catálogo | Pendiente runtime |
| AD-03 | `tb_payment_methods` | CRUD m?todo de pago admin | 201/200/204 | Pendiente runtime |
| AD-04 | `tbd_products_categories` | Asociar producto-categoría válida | 201/200; FK válida | Pendiente runtime |
| AD-05 | `tbd_products_users_providers` | Asociar seller/producto válido | 201/200; propiedad | Pendiente runtime |
| AD-06 | `tbd_users_wishlist_products` | Agregar/quitar wishlist propio | 201/204; sin duplicado | Pendiente runtime |
| AD-07 | `tb_carts`/`tbd_cart_items` | Agregar item y checkout | 201/200/202 según tracking | Pendiente runtime |
| AD-08 | `tbd_order_items` | Pedido crea partidas coherentes | items > 0; totales correctos | Pendiente runtime |
| AD-09 | `tb_shipments` | Crear envío para pedido válido | 201; estado válido | Pendiente runtime |
| AD-10 | `tb_order_cancellations`/items | Cancelación parcial/total | 201; estado consistente | Pendiente runtime |
| AD-11 | `tb_returns`/items | Solicitud de devolución | 201; referencia pedido/item | Pendiente runtime |
| AD-12 | `tb_payments`/`tb_payment_transaction`/`tb_refunds`/`tbd_user_payment_methods` | Flujo pago-transacción-reembolso-m?todo guardado | 201/200; FKs y estados válidos | Pendiente runtime |

## Validaci?n t?cnica complementaria de auditor?a

El replay aislado de SQL/Mongo (evidencia `../evidencias/validacion-u3/replay-auditoria-mongo-aislado-20261209.json`) es una prueba t?cnica adicional; no se cuenta como caso acad?mico ni sustituye LOG-01..LOG-06. Se ejecut? desde el VPS con la imagen de REST U3 y motores sint?ticos en red interna Docker.
