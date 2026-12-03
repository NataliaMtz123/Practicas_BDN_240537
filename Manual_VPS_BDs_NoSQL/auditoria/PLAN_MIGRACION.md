# Plan de integración, privilegios y recuperación

## Estado desplegado y reversión

El corte definitivo se completó. El respaldo privado es /home/ubuntu/final-etl240537.HyaBiz/ y el histórico restaurado se conserva además en db_test_historico_240537. Para revertir un problema de la aplicación, restablecer primero las definiciones y datos históricos exactos de las ocho entidades desde el archivo previo, sin restaurar ni sobrescribir los objetos canónicos. Reincorporar únicamente la lectura de esas ocho entidades al rol bdn_graphql_reader. Luego recuperar el archivo de entorno, los archivos de despliegue y la imagen anterior desde el respaldo y recrear solo GraphQL. Comprobar HTTPS antes de retirar tráfico del origen nuevo. Conservar col_logs y sus roles. Los permisos generales previos están respaldados para contingencia, pero restaurarlos mientras col_logs siga en db_test volvería a exponer la auditoría y requiere una decisión de seguridad previa.

## Plan vigente: cuatro tablas en ecommerce

Los apartados anteriores de ampliación SQL quedan como historial. El ETL vigente únicamente admite las cuatro tablas originales en public. Los scripts de ampliación y seed anteriores están bloqueados por defecto. La corrección PostgreSQL ya se aplicó en el VPS y archivó las seis tablas adicionales fuera de ecommerce en un volcado completo restaurado de prueba. La siguiente secuencia registra los controles aplicados y los pasos pendientes.

### Secuencia y estado de activación

1. Confirmar el estado inicial. Antes del corte ecommerce tenía diez tablas por la ampliación anterior. Guardar un respaldo nuevo completo con pg_dump, roles, permisos y dependencias. Comprobar la restauración completa en una base de archivo independiente de ecommerce o una instancia aislada. Conservar el archivo en almacenamiento privado y persistente. Verificar conteos y huellas de las diez tablas.
2. Tras autorizar la retirada de las seis tablas adicionales, identificar y detener sus consumidores. Hacer la retirada explícita y transaccional con DROP TABLE y RESTRICT, únicamente después de recuperar el respaldo de prueba. Cualquier dependencia externa debe bloquear la retirada. Validar que ecommerce contiene solo cuatro tablas en public y ninguna en otros esquemas de usuario. Comparar la huella de las 33 filas antes y después. No se usarán filtros de pgAdmin.
3. Identificar los consumidores de app_web y app_movil antes de cambiar sus privilegios. Conservar las tres colecciones manuales de MongoDB y sus cinco vistas bdn240537, y verificar de nuevo su respaldo. El esquema principal usará las colecciones canónicas al activar el modo ETL.
4. Aplicar los scripts vigentes de colecciones, índices y vistas después de comprobar los permisos. Si existe una colección homónima con otro validador, el script detiene la operación. Ejecutar simulación, carga, repetición y verificación. Etiquetar el nuevo manifiesto como producción solo si ambos motores son activos.
5. Configurar permisos Bearer del conjunto nuevo y la cuenta de escritura de auditoría. Activar GRAPHQL_DATASET=etl y recrear únicamente GraphQL. En v1, el seguimiento, el resumen y la agrupación usarán las órdenes de vendedores de la colección canónica. Mantener las URL y la autenticación. Verificar desde HTTPS y Mongo Express.

El respaldo del corte está en /home/ubuntu/corte-cuatro240537.HbDOsq/. Los controles 1 y 2 se completaron. Del paso 4 se aplicaron tres colecciones nativas y cuatro vistas, sin carga. El modo BDN_DEFER_AUDIT=1 omite la colección y la vista de auditoría mientras las cuentas amplias no estén resueltas. Al reanudar con permisos verificados se ejecutan los mismos scripts sin esa variable. El cambio público de GraphQL aplicado en esta etapa solo actualiza ExampleQuery.

### Reversión

Antes de confirmar la retirada de tablas, ROLLBACK conserva la situación inicial. Después, un incidente se investiga o recupera en la base de archivo independiente, sin reinstalar tablas dentro de ecommerce. Si falla GraphQL, seleccionar GRAPHQL_DATASET=legacy o recuperar su imagen anterior y recrear solo el servicio. Mantener intactos el histórico y los nuevos documentos para diagnóstico. Si se cambiaron roles, restaurar su asignación anterior después de aislar el tráfico de col_logs. No se solicita autorización para borrar documentos ETL ni sus respaldos.

## Punto de control del despliegue autorizado

Ya se restauraron satisfactoriamente los respaldos actualizados en contenedores aislados y se aplicaron los scripts relacionales en `ecommerce`. Para reanudar, identificar los consumidores de `app_movil` y las conexiones de `app_web` que no se pudieron vincular al contenedor GraphQL. Confirmar con sus responsables las operaciones necesarias y probar la asignación de roles explícitos. Mientras sigan vigentes permisos `readWrite` de alcance general, no se creará `col_logs` ni se activará el origen nuevo de GraphQL.

El respaldo vigente está en `/home/ubuntu/produccion-etl240537.xLhxyY/`. Incluye una copia verificada del archivo histórico original. La etapa PostgreSQL ya aplicada se conserva aunque se posponga la activación de GraphQL. Para revertir una futura activación, usar la copia de los scripts y el ID de la imagen anterior registrados en ese directorio. Si se autoriza un cambio de roles, las asignaciones previas están en `mongo-metadata.json`.

## Actualización tras confirmar el origen manual

Esta sección sustituye la propuesta previa de recuperar identidades históricas y crear alias. Los 44 documentos se reconocen como históricos de origen manual. La opción vigente usa cuatro colecciones nativas y un conjunto nuevo generado en PostgreSQL. Se conservan los documentos históricos, sus vistas y sus consumidores de compatibilidad.

1. Antes de activar, tomar un respaldo fresco de PostgreSQL y MongoDB, de Compose y del código de GraphQL. El archivo histórico `/home/ubuntu/etl-bdn240537.wfZjKo/historico.archive.gz` ya se restauró en una instancia aislada. Guardar también las asignaciones efectivas de roles y la imagen actual de GraphQL.
2. Aplicar las dos migraciones aditivas PostgreSQL después de revisar las asociaciones y el seed. Su DDL y DML afectan únicamente tablas nuevas. Confirmar que las cuatro tablas originales conserven sus 33 registros.
3. Acordar cuentas técnicas y el reemplazo de `readWrite` amplio antes de crear `col_logs`. Con los permisos autorizados, crear las cuatro colecciones nativas, índices y cinco vistas. No ejecutar `compatibilidad_rubrica.js`, pues sus alias ocuparían los nombres requeridos.
4. Ejecutar simulación, carga, repetición y verificación del ETL con manifiestos privados. Mantener GraphQL en modo `legacy` mientras la colección nueva esté incompleta.
5. Configurar por canal seguro el escritor de auditoría y el mapa de permisos para los IDs del conjunto ETL. Activar `GRAPHQL_DATASET=etl` y recrear solo GraphQL. Su esquema principal cambia a las proyecciones ETL y `sendingTracking` en v1 usa seguimiento canónico. Las demás operaciones históricas en v1 conservan sus fuentes. Los cinco servicios, las URL y el proxy permanecen.
6. Para revertir la activación, restaurar `GRAPHQL_DATASET=legacy` y la imagen/configuración respaldada. Restaurar las asignaciones de permisos anteriores si se cambiaron, tras restringir de nuevo el acceso a la auditoría. Conservar tablas y colecciones nuevas aisladas del tráfico en vez de borrarlas. Cualquier recuperación destructiva se evalúa aparte.

En esta fase solo se solicita autorización para esos cambios aditivos y la activación. El diseño de escrituras sigue siendo SQL primero. Los registros administrados por ETL se protegen contra ediciones directas con comprobación de identidad y hash. Las vistas anteriores permanecen sobre el histórico y las nuevas sobre las colecciones canónicas. La [auditoría aislada](AUDITORIA_FINAL.md) contiene las pruebas ejecutadas.

## Estrategia anterior de recuperación (histórica)

Conservar `ecommerce` como conjunto de demostración. La base anterior ofrece una referencia de esquema PostgreSQL, pero no tiene filas. El mayor solapamiento observado es de 32 IDs por candidato y ninguna identidad verificada. Solicitar el volcado de la fuente que alimentó MongoDB, o el manifiesto de extracción con claves y relaciones. Debe incluir usuarios, catálogo, orden general, órdenes de vendedor, líneas, ofertas, direcciones, envíos y su historial si existe. Una relación con `tbb_orders.ID` debe distinguirse de `tb_buyer_orders.ID`; para una línea, verificar además el producto por la tabla de ofertas cuando se use `product_offer_ID`.

Una vez localizada y autorizada la fuente, restaurar MySQL en un entorno aislado si el archivo es de ese motor. Convertir a PostgreSQL en una base independiente `ecommerce_original_validacion` preservando las claves, con `BIGINT` para IDs compatibles, `numeric` para cantidades exactas, restricciones equivalentes de estados, conversión explícita y documentada de fechas y tipos booleanos. Verificar PK, FK, restricciones e índices, ajustar secuencias al máximo de cada tabla y comparar comprador, dirección, líneas y envío. El origen relacional definitivo se activará tras aceptar el resultado. El conjunto de demostración queda en `ecommerce` o en un esquema separado mediante un cambio posterior autorizado. Deshacer una futura activación volviendo a la conexión previa y conservando ambas bases.

## Propuesta anterior de vistas de compatibilidad (descartada)

**Diagnóstico.** Los resolvers y cinco vistas funcionan con los nombres actuales. Los nombres de la rúbrica faltan.

**Propuesta.** Ejecutar [compatibilidad_rubrica.js](../mongodb/compatibilidad_rubrica.js) con un administrador autorizado. Crea tres vistas de lectura `col_users_adress`, `col_products_reviews` y `col_shipment_tracking`. Comprueba los orígenes, rechaza colisiones y verifica conteos. Las vistas referencian las colecciones actuales y conservan el conjunto de documentos sin duplicarlo. Los permisos efectivos de cada consumidor deben confirmarse tras el cambio. Una vista de lectura solo satisface el criterio si el docente acepta vistas como nombres de compatibilidad.

**Impacto y reversión.** Agrega tres nombres en `db_test`. No cambia resolvers ni los índices o validadores de las colecciones base. Para revertir, retirar exclusivamente las tres vistas nuevas después de verificar sus definiciones, con autorización. El respaldo previo contiene los datos y metadatos actuales. Si se requieren colecciones nativas escribibles con esos nombres, aplazar el cambio hasta validar en un entorno aislado un plan que conserve índices, validadores, vistas, permisos y escrituras.

## Matriz propuesta de privilegios funcionales

El alcance individual se aplica en la API tomando el sujeto de la credencial validada. El ID enviado por el cliente jamás concede permisos. PostgreSQL y MongoDB utilizan cuentas técnicas de mínimo privilegio para el backend. Estos roles de aplicación están propuestos y aún no se han asignado.

| Rol | PostgreSQL de negocio | MongoDB y GraphQL | Restricción |
|---|---|---|---|
| superadmin | Administración funcional y consulta de auditoría | Gestión funcional y lectura de logs, con auditabilidad | Sin elevar automáticamente a superusuario de motor |
| admin | CRUD autorizado de catálogo y órdenes | Operaciones administrativas previstas del negocio | Sin administrar roles privilegiados ni borrar logs |
| seller | Lectura de sus órdenes y ofertas | Consulta de sus productos y seguimiento de sus órdenes | Verificar titularidad del vendedor por cada registro |
| buyer | Lectura de catálogo y órdenes propias | Escritura de domicilios y reseñas propias | Validar titularidad y compra antes de escribir |
| support | Lectura limitada de órdenes y envíos | Consulta de estado y transiciones expresamente permitidas | Proyección mínima de datos privados |
| common | Lectura de catálogo autorizado | Lectura de reseñas públicas | Sin acceso a domicilios ajenos ni escritura |
| not_registered | Sin conexión SQL | Solo consultas públicas autorizadas | Sin credencial interna, escritura o domicilio |

Mantener las cuentas pgAdmin existentes. Antes de sustituir la conexión compartida `equipo240537`, validar un rol PostgreSQL de lectura limitado a la base autorizada y las dependencias de otros clientes. Antes de habilitar escrituras GraphQL, acordar la superficie protegida y la política de roles. La ruta de compatibilidad existente seguirá disponible.

## Trazabilidad y pruebas de escritura

Proponer `col_logs` como colección append-only para eventos de API, con permisos de inserción acotados, lectura de auditoría y modificación denegada al rol operativo. Registrar hora UTC, identificador de solicitud, sujeto y rol, acción, colección, identificador, resultado y diferencias de campos permitidos. Registrar IP solo a partir de un proxy de confianza configurado y con la finalidad acordada. Los logs excluirán credenciales, direcciones y cuerpos completos.

MongoDB es standalone. Sin transacciones multidocumento no se puede prometer atomicidad entre la escritura funcional y una segunda colección de logs. La implementación debe usar un diseño durable verificable o aprobar una topología que permita transacciones antes de prometer esa garantía. La auditoría de GraphQL cubrirá las operaciones de API instrumentadas, y requiere pruebas independientes de CRUD, permiso y fallo de auditoría. Los change streams no cubren lecturas ni atribuyen por sí solos al usuario de aplicación. Las pruebas se harán en una copia aislada con documentos de prueba marcados, tras autorización. [Change streams de MongoDB](https://www.mongodb.com/docs/manual/changeStreams/)

## Respaldo y recuperación

Directorio privado del VPS `/home/ubuntu/auditoria-bdn240537.hOzZtb/`. Contiene los dos `pg_dump -Fc`, el archivo MongoDB gzip con datos y usuarios/roles de `db_test`, copias del despliegue GraphQL y Nginx, registro de redes, volúmenes, roles y conteos, y `SHA256SUMS`. Los dos volcados PostgreSQL pasaron `pg_restore --list` y lectura completa con `pg_restore -f /dev/null`. El archivo MongoDB pasó `mongorestore --dryRun`. Esas verificaciones no constituyen una restauración aislada completa.

Ante un incidente, verificar primero `sha256sum -c SHA256SUMS`. Para PostgreSQL, restaurar con `pg_restore --exit-on-error --single-transaction` a una base independiente vacía y ejecutar [el SQL de auditoría](../postgresql/01_auditoria.sql). Para MongoDB, restaurar el archivo con `mongorestore --archive --gzip` en una instancia aislada, con credenciales de esa instancia, y comparar conteos, validadores, índices, vistas y roles antes de considerar un cambio de conexión. Evitar restaurar usuarios de prueba sobre el entorno activo. Si es necesario revertir GraphQL, conservar y comprobar el cambio de imagen con la copia de despliegue y recrear solo ese servicio. Validar Nginx con `nginx -t` antes de cualquier cambio autorizado.
