# Guía de evidencias finales

Las pruebas marcadas **comprobadas en producción** ya tienen resultados técnicos en manifiestos. Las capturas deben ser reales, tomadas en las interfaces indicadas y sin contraseñas, tokens, datos personales ni ventanas de terminal que muestren secretos. La rúbrica oficial sigue pendiente de localizar; los números son provisionales conforme a la matriz.

## A. VPS

### A-01 — `A01_vps_recursos.png`

- Indicadores: 1–2, 4 puntos. Plataforma: PowerShell/SSH. Usuario: `ubuntu` con acceso sudo. Enlace: no aplica.
- Comando: `hostnamectl`, `uname -a`, `cat /etc/os-release`, `nproc`, `free -h`, `df -h /`, `uptime`.
- Resultado: Ubuntu 24.04.5 LTS, 4 vCPU, 7.6 GiB RAM, disco 72 GiB, IP de VPS 148.113.247.81. No se verificó proveedor.
- Pasos: captura el bloque completo; omite listas de procesos o secretos. Manual: infraestructura.

### A-02 — `A02_cuentas_integrantes.png`

- Indicadores: 3–4, 4 puntos. Plataforma: SSH. Usuario: cada integrante desde su propia cuenta.
- Comando individual: `id` y `groups`.
- Pendiente: prueba personal por integrantes; no cambiar contraseñas ajenas ni compartir capturas de `/etc/shadow`.
- Manual: administración del VPS.

## B. Docker Compose

### B-01 — `B01_compose_servicios.png`

- Indicadores: 5–6, 4 puntos. Plataforma: SSH.
- Comandos: `docker --version`; `docker compose version`; `sudo docker ps -a`; `sudo docker compose ls`; `sudo docker ps -a --format 'table {{.Names}}\t{{.Status}}\t{{.Label "com.docker.compose.project"}}'`.
- Resultado: los cinco servicios de `natalia-nosql` activos. Manual: arquitectura.

### B-02 — `B02_volumenes_red_config.png`

- Indicadores: 7, 8, 9, 11, 12. Plataforma: SSH.
- Comandos: `sudo docker compose -f /home/natalia.martinez/Manual_VPS_BDs_NoSQL/docker-compose.yml --project-directory /home/natalia.martinez/Manual_VPS_BDs_NoSQL config -q`; `sudo docker volume ls`; `sudo docker network ls`.
- Resultado: Compose válido, red bridge dedicada, volúmenes persistentes; todos los contenedores `Up`. No mostrar `docker compose config` sin filtrar: incluye valores secretos.
- Manual: despliegue y persistencia.

## C. Puertos y conexiones

### C-01 — `C01_puertos_firewall_https.png`

- Indicadores: 13–16, 19. Plataforma: SSH.
- Comandos: `sudo ss -tulnp`; `sudo ufw status verbose`; `sudo nginx -t`; `curl -I https://xicode.site/graphql`.
- Resultado observado: MongoDB/PostgreSQL/GraphQL enlazados a loopback; UFW activo; TLS/NGINX válido con advertencia de opciones TLS duplicadas. También hay reglas/puertos compartidos de otros proyectos que no se alteraron.
- Manual: red y seguridad.

### C-02 — `C02_mongosh_admin_tunel.png` — pendiente desde Windows

- Indicadores: 17, 2 puntos. Plataforma: dos ventanas PowerShell. Cuenta: `admin_nosql` (rol `root`, base de autenticación `admin`).
- Ventana 1, conservar abierta:

```powershell
ssh -N -o ExitOnForwardFailure=yes -L 127.0.0.1:27018:127.0.0.1:27017 ubuntu@148.113.247.81
```

- Verifica el host SSH con la huella confirmada `SHA256:DkxhmR1yPPNb7n7uqfmm4tYzLGNX6Pr4G9Y4XJ3ytr8` si aparece el aviso. Escribe la contraseña SSH en el prompt; no la incluyas en el comando.
- Ventana 2:

```powershell
mongosh "mongodb://127.0.0.1:27018/db_test?authSource=admin" --username admin_nosql --eval 'printjson(db.getCollectionInfos().map(x => x.name).sort())' --password
```

- Mongosh solicitará la contraseña interactivamente y mostrará los nombres del catálogo.
- Resultado esperado: el catálogo de 10 elementos. No publiques usuarios/roles administrativos ni cadenas de conexión.

### C-03 — `C03_mongosh_limitado_tunel.png` — pendiente desde Windows

- Indicadores: 18, 2 puntos. Misma ventana de túnel. Cuenta: `usuario_consulta`, autenticación `db_test`.

```powershell
mongosh "mongodb://127.0.0.1:27018/db_test?authSource=db_test" --username usuario_consulta --eval 'printjson({resenaVisible: db.vw_public_reviews.findOne({}, {_id: 1}) !== null}); for (const n of [''col_users_adress'', ''col_logs'']) { try { db.getCollection(n).findOne(); throw new Error(n) } catch (e) { if (e.code !== 13) throw e; printjson({coleccion: n, denegado: e.code}) } }' --password
```

- Escribe la contraseña en el prompt. La salida esperada muestra `resenaVisible: true` y dos denegaciones con código 13.
- Manual: acceso remoto seguro. No se ha ejecutado todavía desde este equipo Windows.

## D. Roles y privilegios

### D-01 — `D01_matriz_privilegios.png`

- Indicadores: 20–29, 18 puntos. Plataforma: archivo [`auditoria/MATRIZ_PRIVILEGIOS.md`](../auditoria/MATRIZ_PRIVILEGIOS.md) y Apollo Sandbox.
- Resultado real: buyer 6 CRUD propio, seller 4 orden propia, vendedor ajeno denegado, support/common lectura limitada, admin/superadmin CRUD temporal permitido, anónimo sin token denegado en recursos privados.
- Captura una sola página de la matriz y una respuesta FORBIDDEN desde Sandbox; no incluir Bearer visible.
- Manual: seguridad y roles.

## E. MongoDB, JSON Schema, índices y vistas

### E-01 — `E01_catalogo_mongoexpress.png`

- Indicadores: 30–33, 38, 41. Plataforma: <https://xicode.site/express/db/db_test/>.
- Inicia sesión con credenciales existentes de Mongo Express cuando el navegador las solicite. Resultado: 4 colecciones, 5 vistas y `system.views`; no usar filtros de interfaz para ocultar colecciones.
- Las nueve rutas ya se verificaron por HTTPS. Captura el catálogo y las rutas necesarias para acreditar los indicadores. La pantalla vacía de `vw_seller_reviews` es un resultado válido. Evita mostrar domicilios o registros de auditoría con información privada.
- Las pruebas personales de mongosh por túnel SSH siguen pendientes. Usa las cuentas de C-02 y C-03.
- Manual: estructura MongoDB.

### E-02 — `E02_conteos_funcionales.png`

- Indicadores: 31–39, 20 puntos combinados. Plataforma: mongosh dentro del VPS o Mongo Express autenticado.
- Comandos:

```javascript
db.col_users_adress.countDocuments({})
db.col_products_reviews.countDocuments({})
db.col_shipment_tracking.countDocuments({})
db.col_logs.countDocuments({})
```

- Resultado: 10, 10, 10 y 427 eventos al corte final (355 GraphQL). Conteo de logs es acumulativo.
- Manual: población y trazabilidad.

### E-03 — `E03_validadores_indices_explain.png`

- Indicadores: 35–37, 40, 42. Plataforma: mongosh.
- Comandos: `db.getCollectionInfos()`; `db.col_users_adress.getIndexes()`; `db.col_products_reviews.getIndexes()`; `db.col_shipment_tracking.getIndexes()`; las consultas del manifiesto de consistencia con `.explain("executionStats")`.
- Resultado: tres validadores `strict/error`; documento incompleto rechazado con 121; filtros de domicilio, reseña y orden usaron índices compuestos/de referencia con una clave y un documento examinados.
- Manual: validación y rendimiento.

### E-04 — `E04_vistas_mongo.png`

- Indicador: 41, 1 punto.
- Comandos: `db.vw_logs_denied.countDocuments({})`; `db.vw_public_reviews.countDocuments({})`; `db.vw_seller_reviews.countDocuments({})`; `db.vw_shipments_in_transit.countDocuments({})`; `db.vw_user_addresses.countDocuments({})`.
- Conteos al último informe: 41, 10, 0, 3 y 10. La vista seller queda vacía porque no existe relación SQL producto–vendedor verificable.
- Manual: vistas.

### E-05 — `E05_consistencia_relacional.png`

- Indicador: 39, 2 puntos. Plataforma: `auditoria/MANIFIESTO_CONSISTENCIA_PRODUCCION.json`.
- Resultado: 60 referencias evaluadas, 60 válidas, cero huérfanas/incompatibles; cuatro tablas SQL con 33 filas. Captura JSON en un visor/editor sin exponer domicilios.
- Manual: integración SQL–NoSQL.

## F. GraphQL, CRUD y auditoría

### F-01 — `F01_graphql_consultas_10.png`

- Indicadores: 44, 48. Plataforma: <https://xicode.site/graphql>.
- Ejecuta `allReviews`, `reviewsByProduct(productId:9)` y `reviewsPaginated(page:1,limit:2)` y página 5, desde [`graphql/consultas.md`](../graphql/consultas.md).
- Resultado: 10 reseñas y cinco páginas; Apollo Sandbox conserva `ExampleQuery`.
- Manual: consultas GraphQL.

### F-02 — `F02_graphql_domicilio_autorizado_denegado.png`

- Indicadores: 24, 27–29. Endpoint principal. Ejecuta `userAddresses(userId:6)` con Bearer buyer6 y luego sin token o solicitando user1. Selecciona solo `user_id` y `__typename`, no dirección completa.
- Resultado: lectura propia permitida; anónimo `UNAUTHENTICATED`; otro titular `FORBIDDEN`. Esconde la sección HTTP Headers antes de capturar.
- Manual: autenticación.

### F-03 — `F03_mutaciones_crud.png`

- Indicadores: 43–46, 48. Plataforma: Apollo Sandbox principal.
- Código completo y variables: [`graphql/consultas.md`](../graphql/consultas.md). Ejecuta CREATE, READ, UPDATE y DELETE sobre documento temporal; copia el ID recién devuelto en UPDATE/DELETE. Colecciones: domicilios, reseñas y seguimientos.
- Resultado: operaciones reales comprobadas y documentos de prueba eliminados; el mínimo 10/10/10 se conserva. Auditoría: `pending/success` para writes y `success` para reads.
- Manual: CRUD GraphQL.

### F-04 — `F04_mutaciones_denegadas.png`

- Indicadores: 24–29, 47. Prueba sin token, buyer sobre otro titular, seller sobre orden ajena, buyer con producto SQL inexistente y soporte intentando leer domicilios.
- Resultados: `UNAUTHENTICATED`, `FORBIDDEN` o `BAD_USER_INPUT`; evento `denied` en `col_logs` y visible en `vw_logs_denied`.
- Manual: controles y auditoría.

### F-05 — `F05_logs_denegados_ip.png`

- Indicador: 47, 2 puntos. Plataforma: Mongo Express vista `vw_logs_denied` o query administrativa sin capturar datos sensibles.
- Resultado final: 427 eventos totales, 355 GraphQL; cinco con IP verificada a través de Nginx y 350 con `source_ip:null`. Nginx reemplaza `X-Real-IP`; no confiar en `X-Forwarded-For` enviado por cliente. No editar logs históricos.
- Manual: auditoría y limitaciones.

### F-06 — `F06_respuesta_publica_seguimiento.png`

- Indicadores: 15, 48. Endpoint de compatibilidad. Query `sendingTracking(limit:10)` de `graphql/consultas.md`.
- Resultado: 10 documentos; seguimiento de orden 4 y 8 pendientes, orden 2 con dos paquetes y flag de simulación.
- Manual: GraphQL de compatibilidad.

## G. Manual y repositorio

### G-01 — `G01_estructura_repositorio.png`

- Indicadores: 55–56. Plataforma: explorador de archivos/VS Code, rama `Manual_VPS_BDs_NoSQL`.
- Muestra README, Compose, `.env.example`, seis scripts MongoDB, `graphql/src`, ETL, auditoría y guías. No mostrar `auditoria/privado/` ni `.env`.
- Manual: anexos.

### G-02 — `G02_pdf_final.png` — pendiente

- Indicadores: 50–54. Crear únicamente después de capturar las pruebas externas y recibir conclusiones del equipo. El PDF definitivo no se ha generado.

## Persistencia — comprobada; captura pendiente

El reinicio autorizado de los cinco servicios de `natalia-nosql` ya se realizó. Toma una sola captura comparativa usando [`auditoria/PRUEBA_PERSISTENCIA_20261203.md`](../auditoria/PRUEBA_PERSISTENCIA_20261203.md): muestra el comando y los conteos antes/después, los tres volúmenes conservados y el resultado de consultas/endpoints. La prueba personal de mongosh desde Windows continúa pendiente.

## Capturas para la entrega

En esta carpeta hay guías y marcadores, pero todavía no hay archivos de captura. Usa las pruebas y resultados guardados para documentar CRUD, auditoría y persistencia.

| Evidencia | Dónde y cómo obtenerla |
|---|---|
| Acceso y permisos individuales (3–4) | Cada integrante entra por SSH con su cuenta y captura `id` y `groups`. Conserva un archivo A-02 por integrante. |
| Acceso externo (17–18) | Desde Windows, ejecuta C-02 y C-03. Captura el catálogo administrativo y la lectura permitida con las dos denegaciones. |
| VPS, Compose y red | Usa A-01, B-01, B-02 y C-01. Limita las capturas a los servicios y puertos del proyecto. |
| PostgreSQL y pgAdmin | Inicia sesión en `/pgadmin/browser/`. Captura el árbol de `ecommerce` con las cuatro tablas y anexa la salida existente de los 33 registros. |
| Mongo Express y MongoDB | Captura E-01 y abre `/express/db/db_test/system.views` con una cuenta HTTP autorizada. Deben verse cinco definiciones. Usa E-02 a E-05 para conteos, esquemas, índices y consistencia. |
| Roles, GraphQL y auditoría | Captura D-01 y F-01/F-06. Para F-02 a F-05 incorpora evidencia existente o reproduce el resultado guardado como transcripción identificada. Preserva el alcance temporal de cada prueba y oculta los datos privados. |
| Persistencia | Captura el cuadro comparativo del informe de persistencia y sus resultados registrados. |
| Repositorio y reporte | Captura G-01 con el árbol del proyecto. G-02 se obtiene del PDF final cuando se autorice generarlo. La evidencia del indicador 56 queda para el escaneo final y el merge autorizado. |

## Estructura del reporte académico definitivo

1. **Portada.** Universidad, programa, asignatura, Unidad 2, docente, grupo, integrantes, matrículas y fecha de entrega. Los datos confirmados están en el README.
2. **Índice.** Generar la paginación al maquetar el PDF.
3. **Objetivo y alcance.** Caso E-Commerce y alcance del escenario de simulación.
4. **Arquitectura y despliegue.** Diagrama de servicios, red, HTTPS, puertos, volúmenes y acceso SSH. Usar `docs/ARQUITECTURA.md`.
5. **Datos y consistencia.** Cuatro tablas, 33 filas, catálogo MongoDB, validadores, índices, vistas y 60 referencias válidas. Identificar campos simulados.
6. **Seguridad y acceso remoto.** Siete roles de aplicación, privilegios MongoDB, autenticación HTTP, túnel y pruebas C-02/C-03.
7. **GraphQL, CRUD y trazabilidad.** Cuatro consultas, compatibilidad, nueve mutaciones, resultados y límite de auditoría de MongoDB Community standalone.
8. **Validación y recuperación.** Persistencia, cierre de Mongo Express y matriz provisional. Distinguir resultados técnicos de capturas individuales.
9. **Conclusiones del equipo.** Aportación y aprendizaje de cada integrante, y conclusión conjunta.
10. **Anexos.** Catálogo GraphQL, evidencias numeradas, matriz cotejada con la rúbrica oficial y referencia al repositorio.
