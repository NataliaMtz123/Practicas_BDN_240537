# Evidencias de Unidad III

Registros obtenidos en las ejecuciones del 7–8 de diciembre de 2026. El equipo conservó los respaldos y las credenciales en el VPS con acceso restringido.

| Evidencia | Qué comprueba |
|---|---|
| [GraphQL en xicode.site](validacion-u3/graphql-xicode-casos-20261211.json) | Verificación HTTPS de GQL-01 y GQL-02, JWT, rol y propiedad, domicilio sintético en MongoDB, lectura REST, correlación con `col_logs`, cinco vistas por base y continuidad SSLIP. El JSON contiene solicitudes automatizadas del VPS. |
| [Apollo Sandbox U2](validacion-u3/graphql-sandbox-u2-xicode-20261211.png) · [Apollo Sandbox U3](validacion-u3/graphql-sandbox-u3-xicode-20261211.png) | Capturas en Chrome de `ExampleQuery` ejecutada con el botón de Sandbox y respuesta HTTP 200 en cada unidad. Las pruebas de mutación y persistencia están en la bitácora HTTPS. |
| [Conteos](validacion-u3/conteos.txt) y [manifiesto](../../Backups/Base_Final_PostgreSQL.manifest.json) | 25 conteos históricos, 231 447 filas y 22 partidas recuperadas |
| [FK y secuencias](validacion-u3/integridad.txt), [restauración](validacion-u3/restauracion.txt) y [sumas del respaldo](validacion-u3/SHA256SUMS.txt) | 39 FK sin huérfanos, subtotales calculados y segunda carga desde el dump nativo. El archivo de sumas corresponde al directorio privado del VPS |
| [Rechazos PostgreSQL](validacion-u3/restricciones-activas.txt) | Aplicación real de FK, CHECK y UNIQUE |
| [Coherencia histórica](validacion-u3/coherencia-historica.json) | Importes y cantidades de seis pedidos y consistencia de cancelaciones y devoluciones |
| [Restauracion MongoDB](validacion-u3/mongo-conteos.txt), [referencias historicas por documento](validacion-u3/referencias-historicas-u2-20261209.json), [conteos preliminares](validacion-u3/correspondencias-mongo.txt) y [rechazos activos](validacion-u3/mongo-restricciones-activas.txt) | 475 documentos, cinco vistas; 30/30 referencias funcionales U2 comparadas en lectura y sin PII expuesta. |
| [Permisos](validacion-u3/privilegios-runtime.txt) y [JWT](validacion-u3/auth-vida-token.txt) | Contenedores con usuario de aplicación, credenciales acotadas y rechazo de tokens expirados o revocados |
| [96 solicitudes](validacion-u3/casos-academicos-ampliado.json) y [matriz de ejecución](../matrices/Matriz_Casos_Prueba.md) | 50 casos HTTP con resultados por acción, estado, identidad académica y correlación. Incluye CRUD, integración, GraphQL, simulación y auditoría |
| [Suite Node previa](validacion-u3/pruebas-node-20261209.json) | 150 pruebas individuales, 11 suites, 0 fallidas; no son los 53 casos academicos. |
| [Ejecucion sintetica de simulacion](validacion-u3/simulacion-volumen-prueba-20261209.json) | Job real COMPLETED con 1 unidad por entidad, seed 240537 y duracion 434 ms; no acredita carga masiva. |
| [Pruebas locales](validacion-u3/pruebas-locales.json) | 144 resultados de contrato, comportamiento y artefactos, en una ejecución separada de la suite HTTP |
| [Cierre de pruebas locales](validacion-u3/pruebas-locales-cierre-20261208.json) | 149/149 pruebas Node.js y 3/3 regresiones Python; cinco pruebas locales de contingencia y replay JSONL. No acredita replay de base de datos en el VPS |
| [Falla MongoDB](validacion-u3/aislamiento-readiness.json), [reconciliación](validacion-u3/reconciliacion-lotes-previos.txt) y [falla SQL en GraphQL](validacion-u3/graphql-pg-aislado.txt) | Dependencias degradadas en contenedores de prueba aislados y recuperación de las escrituras coordinadas |
| [Vista GraphQL](validacion-u3/graphql-vista.txt) y [auditoría CRUD](validacion-u3/auditoria-cuatro-operaciones.txt) | Lectura autorizada de una vista real y correlación de eventos SQL y MongoDB |
| [HTTPS externo](validacion-u3/https-cliente-externo.json) y [captura Swagger](validacion-u3/swagger-https.png) | DNS, certificado, aplicación pública y contrato OpenAPI servidos desde Nginx |
| [Persistencia y disponibilidad](validacion-u3/vps-u3-verificado.txt), [administración](validacion-u3/vps-administracion.txt) y [respaldo operativo](validacion-u3/respaldo-u3-checksums.txt) | Reinicio U3 sin cambios en los arranques U2, acceso administrativo y sumas verificadas |
| [ERD Archify](../archify/README.md) y [captura del módulo de posventa](validacion-u3/archify-cancelaciones-1440x900.png) | Fase B, p. 4: nueve ERD temáticos HTML/SVG; recibos de validación y navegador en `docs/archify/modelo-relacional-fuente/`. Captura real del 8 de diciembre de 2026. |
| [Conciliación histórica U2](validacion-u3/referencias-historicas-u2-20261209.json) | 30/30 documentos funcionales comparados por referencia real; no se cruzaron IDs numéricos de U2 con U3. |
| [Despliegue y replay de auditoría](validacion-u3/despliegue-replay-vps-20261209.json) | Respaldo U3 con SHA y restauración seca verificados, build y reinicio solo de REST U3, HTTPS y continuidad de U2. El replay concluyó sin errores con cero eventos pendientes; no demuestra recuperación de eventos. |
| [Referencias operativas U3](validacion-u3/referencias-u3-operativas-20261209.json) | 50 documentos U3 de domicilios, resenas y seguimientos enlazados por IDs tipados y fuente a PostgreSQL U3; 0 referencias invalidas. seller_order_id no se uso como order_id. |
| [Replay SQL en vivo](validacion-u3/replay-auditoria-vps-20261209.json) | Fase G, pp. 10-11: 11 eventos JSONL reprocesados; IDs y request_id persistidos; permiso append-only verificado. Mongo no tenia lote pendiente. |
| [Replay MongoDB aislado](validacion-u3/replay-auditoria-mongo-aislado-20261209.json) y [script reproducible](../../scripts/verificacion/test_mongo_audit_replay_aislado.sh) | Fase G, pp. 10-11: fallo real de dependencia, JSONL durables, reinicio, replay de ambos motores aislados, IDs correlacionados, redaccion, idempotencia y limpieza sin afectar U2. |
| [Seguridad de dependencias](validacion-u3/dependencias-vps-20261209.json) | npm audit antes/despues, versiones fijadas, pruebas y readiness con dependencias actualizadas. |
| [Informe PDF actual](../../Reporte_Unidad3_Equipo.pdf), [Word editable](../../Reporte_Unidad3_Equipo.docx) y [fuente HTML](../reporte/Reporte_Unidad3_Equipo.html) | PDF de 14 páginas exportado del HTML vigente el 11-12-2026; las 14 páginas se renderizaron y revisaron. El SHA-256 del archivo raíz coincide con el candidato revisado. DOCX regenerado desde la misma fuente HTML; contenedor DOCX y siete capítulos comprobados. |

Las imágenes de [`docs/referencias/ejemplo-api/`](../referencias/ejemplo-api/) se conservan como referencia visual del equipo y no como evidencia del proyecto.


## Cierre final de simulacion y auditoria (9 de diciembre de 2026)

| Evidencia | Que comprueba |
|---|---|
| [Job masivo superadmin](validacion-u3/simulacion-masiva-superadmin-20261209.json) | Fase F, p. 9: 1,400 registros sinteticos creados por endpoint; cantidades, IDs job/request, tiempo, coherencia de pedidos y referencias. No fue una ejecucion desde Swagger. |
| [Smoke de auditoria NoSQL y replay](validacion-u3/simulacion-auditoria-noSQL-replay-20261209.json), [smoke directo final](validacion-u3/simulacion-auditoria-directa-20261209.json) y [correlacion](validacion-u3/auditoria-correlacion-directa-20261209.json) | Fase G, pp. 10-11: baja auditada de identidades temporales, eventos sinteticos SQL/Mongo correlacionados, request/job ID, redaccion e idempotencia. El primer smoke fallido se conserva como resultado historico; el smoke final pasa. |
| [Despliegue U3 y continuidad U2](validacion-u3/despliegue-simulacion-auditoria-20261209.json) | REST U3 healthy/readiness y estado de los servicios U2 tras el despliegue limitado. |
| [Suite Node de cierre](validacion-u3/pruebas-node-cierre-20261209.json) | 156 pruebas individuales aprobadas, cero fallidas, 11 suites. No equivale a los 53 casos academicos ni a ejecucion Swagger. |
| [Guia de demostracion](../GUIA_DEMOSTRACION_DOCENTE.md) | Tabla de 53 casos con rutas/metodos, roles, resultados esperados, JSON sintetico y carpetas de captura. Las capturas permanecen pendientes. |

Las capturas de interfaz Swagger siguen pendientes: no hubo control de navegador en esta sesion. No se atribuyen las pruebas automatizadas a Try it out ni a integrantes sin registro real.

| [Suite Node tras operaciones comerciales (10-12-2026)](validacion-u3/pruebas-node-comerciales-20261210.json) | 162 aserciones aprobadas, 0 fallidas; 11 suites. Incluye validadores, contrato actualizado y denegación anónima de operaciones nuevas. Es verificación local; no demuestra persistencia en el VPS ni pruebas mediante Swagger UI. |
| [Dominio xicode.site y despliegue U3 (11-12-2026)](validacion-u3/xicode-site-api240537-20261211.json) | DNS, certificado TLS aceptado por curl con validación predeterminada, Swagger/OpenAPI/CSS, health, readiness, GraphQL, ruta protegida sin token, servidor OpenAPI actualizado y recreación exclusiva de REST U3. Los cinco contenedores U2 siguieron activos. No acredita ejecución Try it out ni captura desde navegador. |
| [Swagger UI renderizado en Chrome](validacion-u3/swagger-ui-xicode-site-20261211.png) | Captura auténtica del Swagger UI público en Chrome headless: descripción académica, roles, servidor HTTPS `xicode.site/api240537`, botón Authorize y operaciones reales visibles. Es evidencia de render de interfaz, no de ejecución Try it out ni de autenticación. |
| [Estado de privacidad de GitHub (11-12-2026)](validacion-u3/estado-repositorio-github-20261211.json) | El repositorio sigue público; la conexión puede hacer push, pero no tiene permiso admin/maintain. No se modificó visibilidad ni historial; `Base_Final.sql` sigue recuperable del historial previo. |
