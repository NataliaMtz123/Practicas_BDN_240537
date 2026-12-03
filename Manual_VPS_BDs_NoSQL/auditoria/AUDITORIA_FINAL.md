# Auditoría de la integración preparada

## Resultado definitivo de producción

PostgreSQL conserva cuatro tablas y las 33 filas originales. Las huellas de las cuatro tablas coinciden con las de la restauración anterior al corte. El catálogo activo de MongoDB contiene exactamente diez elementos: cuatro colecciones nativas con validadores, cinco vistas y system.views. Mongo Express muestra los diez en su listado. La interfaz 1.0.2 intenta ejecutar un comando no admitido al abrir el detalle de una vista; el enlace nativo de exportación JSON de vw_logs_denied sí funciona. La cuenta evaluador_lectura pudo consultar tanto la vista como col_logs.

| Colección | Documentos | Índices |
|---|---:|---:|
| col_users_adress | 10 | 3 |
| col_products_reviews | 3 | 4 |
| col_shipment_tracking | 7 | 6 |
| col_logs | 52 al cierre de la comprobación | 2 |

Las vistas vw_logs_denied, vw_public_reviews, vw_seller_reviews, vw_shipments_in_transit y vw_user_addresses devolvieron 4, 3, 0, 2 y 10 resultados respectivamente. vw_seller_reviews permanece vacía porque el modelo no demuestra qué vendedor corresponde a una reseña. Los 52 registros de auditoría se componen de 20 intentos de creación ETL y sus 20 resultados exitosos, 6 lecturas de verificación ETL, 2 lecturas autorizadas de domicilios GraphQL y 4 denegaciones GraphQL.

El ETL de producción creó 20 documentos y la segunda ejecución dejó los mismos 20 sin cambios. La verificación posterior al retiro del histórico reconstruyó sus proyecciones y comprobó 37 referencias obligatorias, cero huérfanas y cero duplicados. El resultado no acredita compras verificadas ni ventas cuando PostgreSQL no contiene esas relaciones.

GraphQL público mantiene las cuatro consultas principales, con ExampleQuery que devuelve tres reseñas. Se probaron el filtro por producto, la paginación, un domicilio autorizado, el acceso sin credencial, el acceso a otro titular, siete seguimientos y las consultas heredadas de direcciones, reseñas y resúmenes. Se conservó el aislamiento de los permisos Bearer antiguos. La credencial de demostración del conjunto nuevo se dejó en un archivo privado del VPS, con alcance solo al usuario sintético 2.

Los 44 documentos históricos y las cinco vistas se conservan en db_test_historico_240537. La verificación previa al retiro comparó huellas canónicas de los documentos, validadores, índices y pipelines. Se mantuvieron los respaldos anteriores. El respaldo del corte definitivo, el ID de la imagen anterior, asignaciones de roles y archivos de verificación están en /home/ubuntu/final-etl240537.HyaBiz/. El script de inicialización canónico se ejecutó otra vez tras la limpieza y no recreó los objetos antiguos.

| Comprobación | Estado |
|---|---|
| PostgreSQL con cuatro tablas y 33 filas originales | CUMPLE |
| Diez elementos de MongoDB y conservación del histórico | CUMPLE |
| ETL de producción y segunda ejecución sin duplicados | CUMPLE |
| Indicador 39 | CUMPLE PARCIALMENTE. Las 37 referencias declaradas funcionan; compras verificadas, vendedor de la reseña y entidad relacional de envío no se acreditan con las cuatro tablas |
| Apollo Sandbox y autorizaciones HTTP | CUMPLE |
| Cinco vistas y acceso a auditoría | CUMPLE. En Mongo Express el detalle de vistas tiene una limitación; la exportación JSON y la consulta autenticada sí funcionan |
| Siete roles funcionales completos y auditoría global del servidor | PENDIENTE DE VERIFICACIÓN |

- [Manifiesto de producción](MANIFIESTO_EXTRACCION_CUATRO_TABLAS_PRODUCCION.json).
- [Verificación posterior al corte](VERIFICACION_ETL_CUATRO_TABLAS_PRODUCCION.json).

## Revisión de la limpieza definitiva

El catálogo activo de MongoDB contiene 16 elementos: tres colecciones canónicas vacías, tres históricas con 44 documentos, cuatro vistas nuevas, cinco vistas históricas y system.views. La auditoría ETL en modo de verificación contra producción confirmó que aún faltan los 20 documentos. El indicador 39 queda pendiente de verificar contra documentos activos.

Generé un respaldo adicional en `/home/ubuntu/organizacion-dbtest240537.PkcUW2/` y validé la lectura del archivo con mongorestore en simulación. La huella de los 44 documentos activos coincide con la huella de la restauración histórica ya comprobada. PostgreSQL mantiene cuatro tablas con 10, 3, 10 y 10 filas. pgAdmin responde con la redirección a login, Mongo Express con el desafío Basic Auth esperado y GraphQL con HTTP 200 y 11 reseñas históricas.

El código local de GraphQL ahora usa las fuentes canónicas también para las direcciones, reseñas y resúmenes de v1 cuando se activa el modo ETL. El servicio público sigue en modo histórico. app_web y app_movil siguen teniendo readWrite y no se identificaron todos sus consumidores. No se puede proteger col_logs frente a ese permiso ni retirar las colecciones que todavía atienden GraphQL. Esta revisión no modificó los datos, roles ni servicios activos.

## Producción: corte definitivo de PostgreSQL, activación MongoDB parcial

Se generaron los respaldos privados de este corte en `/home/ubuntu/corte-cuatro240537.HbDOsq/`. Restauré los dos volcados PostgreSQL y los archivos MongoDB actual e histórico en instancias de validación. El volcado de ecommerce preserva las diez tablas previas. Confirmé los conteos y huellas de las diez tablas contra la restauración, los 44 documentos completos de MongoDB contra ambos archivos y la disponibilidad de sus cinco vistas y validadores. La primera comprobación transaccional PostgreSQL abortó durante el cotejo, antes de retirar tablas. Se normalizó el cálculo de huellas y el cotejo se repitió bajo bloqueo en la transacción definitiva.

Las seis tablas adicionales se retiraron en un único DROP TABLE RESTRICT. El resultado activo es `tb_buyer_orders` (10), `tb_logs` (3), `tb_products` (10) y `tb_users` (10). Se verificaron las huellas de las cuatro tablas conservadas antes de confirmar la transacción y no hay tablas de aplicación en otros esquemas.

| Requisito | Estado actual |
|---|---|
| ecommerce con cuatro tablas y 33 filas | CUMPLE |
| Respaldos nuevos y restauración comprobada | CUMPLE |
| Conservación de 44 documentos y cinco vistas históricas | CUMPLE. Su traslado sigue pendiente porque el GraphQL operativo y v1 aún consultan ese conjunto |
| Cuatro colecciones MongoDB y vistas | CUMPLE PARCIALMENTE. Tres colecciones nativas vacías, con validadores e índices, y cuatro vistas operativas. col_logs y vw_logs_denied quedan pendientes |
| ETL y segunda carga real en ambas bases activas | NO CUMPLE. Solo se hizo simulación en producción; la carga se probó en aislamiento |
| Indicador 39 | CUMPLE PARCIALMENTE. El plan de carga contrasta 37 referencias con la base activa. Falta cargar y verificar los documentos almacenados |
| GraphQL de producción | CUMPLE PARCIALMENTE. ExampleQuery usa product_id y rating; siguen operativos los cuatro campos y el origen histórico |
| Privilegios de auditoría | PENDIENTE DE VERIFICACIÓN. Las cuentas y contraseñas se conservaron; siguen pendientes consumidores de app_movil y conexiones adicionales de app_web |

En producción se crearon `col_users_adress`, `col_products_reviews` y `col_shipment_tracking`, con 3, 4 y 6 índices respectivamente, incluido el índice de _id. Las vistas nuevas son `vw_user_addresses`, `vw_public_reviews`, `vw_seller_reviews` y `vw_shipments_in_transit`. El [manifiesto de simulación en producción](MANIFIESTO_EXTRACCION_CUATRO_TABLAS_PRODUCCION_SIMULACION.json) registra 10, 3 y 7 altas previstas sin escrituras. Los manifiestos de aislamiento se conservan por separado. No existe un manifiesto de carga definitiva.

El respaldo de GraphQL conserva el código anterior y el ID de imagen. Se recreó únicamente GraphQL para activar la operación inicial. Docker Compose, Nginx y las credenciales se conservaron. Las consultas HTTPS se probaron en una sesión HTTP nueva, sin datos de navegador.

## Revisión vigente: cuatro tablas, prueba aislada

El VPS activo sigue con diez tablas PostgreSQL. Esta revisión solo cambió archivos locales y ejecutó pruebas en contenedores aislados. El plan corregido no crea tablas adicionales ni amplía las columnas originales.

| Comprobación aislada | Resultado |
|---|---|
| PostgreSQL | 4 tablas en public; tb_users 10, tb_products 10, tb_buyer_orders 10, tb_logs 3 |
| MongoDB ETL | 10 domicilios, 3 reseñas no verificadas y 7 seguimientos; 20 documentos creados y 20 sin cambios tras repetir |
| Consistencia | 37 comprobaciones de referencias obligatorias, sin huérfanas en el conjunto de prueba |
| Modificación documental | El ETL detectó el conflicto y conservó la edición de prueba |
| Privilegios | Una cuenta de lectura consultó los domicilios. MongoDB rechazó su intento de borrar logs con código 13 |
| Vistas nuevas | vw_user_addresses 10, vw_public_reviews 3, vw_seller_reviews 0, vw_shipments_in_transit 2, vw_logs_denied 2 |
| Auditoría nueva | 20 creaciones y 6 lecturas exitosas del ETL; 1 lectura GraphQL autorizada y 2 denegadas |
| Histórico recuperado | 44 documentos y cinco vistas en una base aislada separada |
| GraphQL aislado | Cuatro consultas exactas, filtros, página 2, domicilio autorizado, dos rechazos y 7 seguimientos agrupados por orden de vendedor |

La [consistencia del modelo corregido](CONSISTENCIA_SQL_NOSQL.md), el [manifiesto de cuatro tablas](MANIFIESTO_EXTRACCION_CUATRO_TABLAS_AISLADO.json) y el [plan vigente](PLAN_MIGRACION.md) sustituyen las instrucciones operativas anteriores. El indicador 39 queda pendiente de verificar en activo y de corroborar con el criterio oficial si exige relaciones adicionales de compra o envío.

## Historial de producción: ampliación aplicada en la fase anterior

**Ejecutado y verificado.** Se actualizaron los respaldos el 3 de diciembre de 2026 a las 07:47:40 UTC y se restauraron los dos volcados PostgreSQL y los dos archivos MongoDB en contenedores aislados. El directorio privado `/home/ubuntu/produccion-etl240537.xLhxyY/` tiene permisos 700. El archivo histórico copiado está en modo 600 y su contenido coincide con el original. Conserva además los respaldos de Compose, GraphQL y Nginx, el ID de la imagen anterior, la fecha, los metadatos de MongoDB y `SHA256SUMS`. En los restaurados MongoDB se comprobaron 44 documentos, cinco vistas, validadores y conteos de índices 2, 3 y 4.

| Tabla original | Filas | Tabla adicional | Filas |
|---|---:|---|---:|
| `tb_users` | 10 | `tb_order_buyers` | 10 |
| `tb_products` | 10 | `tb_user_addresses` | 10 |
| `tb_buyer_orders` | 10 | `tb_order_items` | 10 |
| `tb_logs` | 3 | `tb_product_reviews` | 3 |
| | | `tb_shipments` | 7 |
| | | `tb_shipment_events` | 7 |

Los scripts PostgreSQL terminaron en COMMIT. Se validaron las 11 FK del esquema y las filas originales dieron la misma huella antes y después. Desde el contenedor pgAdmin, una conexión autenticada a `postgres:5432/ecommerce` consultó compradores y envíos. Falta comprobar el inicio de sesión interactivo de las dos cuentas de pgAdmin.

MongoDB conserva los 20 domicilios, 11 reseñas y 13 seguimientos históricos. Su proyección de referencias coincide byte a byte con la exportación anterior. Además, la huella SHA-256 de los 44 documentos completos ordenados por `_id` coincidió entre MongoDB activo, la restauración actualizada y la restauración del archivo histórico. Mongo Express respondió por HTTP interno y mostró las colecciones históricas; su URL pública mantiene el desafío Basic Auth. GraphQL público conserva las cuatro consultas y su ejemplo devolvió 11 reseñas históricas por HTTPS. El modo ETL todavía no sirve tráfico público.

Se ejecutó una carga y una repetición desde PostgreSQL activo hacia MongoDB aislado. Se crearon 20 documentos y la segunda ejecución dejó los 20 sin cambios. `--verify` confirmó el contenido y las referencias. Los hashes coinciden con la prueba aislada original. El [manifiesto de esta ejecución](MANIFIESTO_EXTRACCION_PG_PRODUCCION_MONGO_AISLADO.json) identifica explícitamente el destino aislado. Ningún evento de esta carga se escribió en MongoDB activo.

### Estado de aceptación

| Requisito | Estado | Evidencia o pendiente |
|---|---|---|
| Respaldos, recuperación y archivo protegido | CUMPLE | Restauraciones reales en aislamiento y verificación de huellas |
| PostgreSQL ampliado con preservación del conjunto inicial | CUMPLE | 33 filas originales intactas, seis tablas nuevas, 11 FK validadas |
| Conservación del histórico MongoDB | CUMPLE | 44 documentos intactos según conteos y proyección, copia recuperada con vistas |
| Colecciones, vistas, validadores y auditoría ETL en MongoDB activo | NO CUMPLE | Aplazado por consumidores no confirmados con permisos generales |
| Segunda carga, verificación y manifiesto completo de producción | CUMPLE PARCIALMENTE | Prueba con PostgreSQL activo y MongoDB aislado verificada; falta el destino activo |
| Indicador 39 | CUMPLE PARCIALMENTE | Fuente SQL real preparada y controles verificados en aislamiento; falta destino activo |
| Apollo Sandbox y consultas HTTPS | CUMPLE PARCIALMENTE | Operativo sobre el origen anterior; falta activar y verificar los siete envíos por HTTPS |
| Acceso web autenticado a pgAdmin y Mongo Express | PENDIENTE DE VERIFICACIÓN | Rutas y backend comprobados; falta inicio de sesión con las cuentas del equipo |
| Siete roles funcionales, mutaciones y auditoría integral del motor | NO CUMPLE | Pendiente de diseño y pruebas autorizadas |

### Mutaciones y auditoría complementaria

Para nuevas mutaciones, la escritura debe entrar primero en PostgreSQL en una transacción. Una mutación de domicilio debe derivar `user_id` de la credencial validada. Una reseña necesita una compra del titular, una línea con el producto y un estado permitido. Un envío necesita un actor autorizado para esa orden, una dirección del comprador y una transición de estado permitida. Un mecanismo de entrega duradero del evento hacia MongoDB debe verificar la proyección fracasada o pendiente y permitir reintentos. Las FK y el rechazo de una reseña ajena se probaron en aislamiento; las mutaciones públicas todavía no existen.

La inspección mostró MongoDB standalone sin módulos Enterprise y con profiling en nivel 0. La auditoría nativa configurable para administración y CRUD está documentada para Enterprise. El profiler de Community es una herramienta diagnóstica que puede registrar comandos y datos de consulta, con efectos en almacenamiento, rendimiento y privacidad; no equivale a un registro de auditoría protegido. Change streams requieren otra topología y no capturan lecturas. No se cambió el profiler ni la arquitectura. [Auditoría de MongoDB](https://www.mongodb.com/docs/manual/core/auditing/) · [Profiler](https://www.mongodb.com/docs/manual/reference/command/profile/)

## Ejecutado en aislamiento

Se levantaron PostgreSQL 16, MongoDB 7 y una copia de GraphQL en contenedores temporales, con puertos privados y almacenamiento temporal para las bases. Se aplicó el esquema, se repitió el seed relacional y se restauró el respaldo histórico en `db_history`. La restauración devolvió 20 direcciones, 11 reseñas y 13 seguimientos, y cinco vistas. La carga ETL usó una cuenta MongoDB con el rol técnico preparado.

Se verificaron cuatro colecciones nativas, validadores e índices y las cinco vistas nuevas. Tras las consultas de GraphQL, `vw_logs_denied` mostró dos denegaciones reales. Las otras vistas devolvieron tres reseñas públicas, tres grupos vendedor–producto, dos envíos en tránsito y diez proyecciones de domicilios.

El GraphQL aislado devolvió exactamente las cuatro operaciones principales. Verifiqué tres reseñas, una por producto, paginación, un domicilio autorizado, denegación sin token, denegación por titular distinto y siete envíos desde `sendingTracking` en la URL heredada. La operación `ExampleQuery` se conserva. En la prueba MongoDB, la cuenta de lectura no pudo actualizar documentos. El CRUD aislado creó, leyó, modificó y eliminó un documento temporal y registró los cuatro resultados y el rechazo de una calificación inválida.

El ETL generó 20 eventos de creación exitosa, dos eventos de actualización exitosa y doce verificaciones de lectura al momento de medir. GraphQL generó una lectura autorizada y dos denegadas de domicilios. Los registros `pending` son intentos con su evento de resolución separado. MongoDB standalone no garantiza atomicidad entre colecciones. Una interrupción puede dejar un intento pendiente y exige contraste con la colección objetivo y el manifiesto antes de reintentar. El registro automático abarca el ETL y el resolver protegido. El CRUD auditado fuera de esa capa corresponde al guion de pruebas instrumentado, no a todas las acciones administrativas por `mongosh`. No se registró IP porque estas pruebas no atribuyen una dirección a un proxy de confianza. [Disponibilidad de transacciones MongoDB](https://www.mongodb.com/docs/manual/core/transactions-production-consideration/)

## Pendiente de autorización

No se aplicó DDL, seed ni carga en las bases activas, ni se desplegó el nuevo GraphQL público. El indicador 39 se comprobó para el conjunto aislado. Falta verificarlo en producción, comprobar la vista autenticada de Mongo Express y aplicar el plan de privilegios. No se publicaron mutaciones de negocio ni se configuró auditoría global del servidor.

Consulta el [plan de activación](PLAN_MIGRACION.md), la [matriz de privilegios](MATRIZ_PRIVILEGIOS.md) y el [manifiesto](MANIFIESTO_EXTRACCION.json).
