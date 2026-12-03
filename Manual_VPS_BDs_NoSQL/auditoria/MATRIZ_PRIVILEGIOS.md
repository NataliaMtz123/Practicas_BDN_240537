# Matriz de privilegios comprobada

Las identidades de negocio son grants Bearer de GraphQL con hash SHA-256 y vencimiento; no son roles nativos de MongoDB. Los seis tokens temporales de pruebas vencen el 2 de enero de 2027. El rol `not_registered` se representa por solicitud sin token. Los valores de token no se guardan en este documento ni en Git.

## Roles de la aplicación

| Rol | Identidad de prueba | Lectura | Inserción | Actualización | Eliminación | Restricción y prueba real |
|---|---|---|---|---|---|---|
| `superadmin` | Token privado temporal | Direcciones, reseñas y seguimientos | Sí | Sí | Sí | Consultó domicilio de usuario 1; CREATE/DELETE de domicilio temporal autorizados |
| `admin` | Token privado temporal | Direcciones, reseñas y seguimientos | Sí | Sí | Sí | Consultó domicilio de usuario 1; CREATE/DELETE de domicilio temporal autorizados |
| `seller` | Identidad seller 4 | Seguimientos de su vendedor | Seguimientos propios y órdenes compatibles | Datos documentales permitidos | Seguimientos propios | CREATE/UPDATE/DELETE de seguimiento de orden 4 autorizado; intento sobre orden 2 denegado |
| `buyer` | Identidad buyer 6 | Sus domicilios y reseñas | Sus documentos | Sus documentos | Sus documentos | CRUD real de domicilio/reseña; lectura de user 1 y actualización de reseña ajena denegadas |
| `support` | Token privado temporal | Seguimiento | No | No | No | Lectura de seguimiento permitida; consulta de domicilio denegada |
| `common` | Token privado temporal | Reseñas y seguimiento públicos | No | No | No | Paginación pública permitida; creación de domicilio denegada |
| `not_registered` | Sin credencial | Reseñas y seguimiento públicos | No | No | No | Lectura pública de reseñas permitida; domicilio y mutación sin token denegados con `UNAUTHENTICATED` |

## Cuentas y roles nativos MongoDB

| Cuenta/rol | Base/colección | Lectura | Insertar | Actualizar | Eliminar | Prueba/observación |
|---|---|---:|---:|---:|---:|---|
| `admin_nosql` | `admin` | Administrativa | Administrativa | Administrativa | Administrativa | Usuario nativo con rol `root`; credencial no se modificó |
| `app_web` / `bdn_graphql_reader` | Domicilios, reseñas, seguimientos y colecciones heredadas del API | Sí | No | No | No | `col_logs.update_one` denegado con código 13 |
| `bdn_graphql_mutator` | Tres colecciones funcionales | Sí | Sí | Sí | Sí | No incluye privilegios sobre `col_logs`; intento de actualización de auditoría denegado con código 13 |
| `bdn_graphql_auditor` / `bdn_graphql_audit_insert` | `col_logs` | No | Sí | No | No | Inserción usada por eventos reales del API |
| `bdn_etl_runner` / `bdn_etl_writer` | Colecciones de negocio y registro de auditoría | Sí | Sí | Sí en colecciones ETL | No permiso de borrar auditoría | Cuenta instrumental del ETL |
| `app_movil` / `bdn_mobile_reader` | `vw_public_reviews`, `vw_shipments_in_transit` | Sí | No | No | No | Lectura limitada a vistas |
| `usuario_consulta` / `rol_consulta` | `vw_public_reviews`, `vw_shipments_in_transit` | Sí | No | No | No | Se retiró el permiso previo de lectura a todas las colecciones; contraseña conservada |
| `evaluador_lectura` | Dos vistas públicas y metadatos de `system.views` | Sí | No | No | No | Permisos efectivos confirmados. Carece de `find` en domicilios y logs. |
| `mongoexpress_evaluator_ro` | Propuesta, no creada | Solo lectura de las cuatro colecciones y cinco vistas | No | No | No | Pendiente de autorización. Identidad fija de backend para la interfaz detrás de Basic Auth Nginx; alcance `db_test` únicamente. Diseño y pruebas requeridas en `auditoria/PROPUESTA_MONGO_EXPRESS_LECTURA_EVALUACION.md`. |

MongoDB no aplica restricciones de propiedad por documento en sus roles nativos. Las cuentas buyer/seller no reciben usuarios ni credenciales MongoDB; GraphQL valida titularidad antes de leer o mutar. `app_web` es una credencial de servicio privada del contenedor, no una cuenta entregada al usuario final. Si se entrega esa credencial a terceros, la restricción por propietario podría eludirse; no debe distribuirse.

Mongo Express usa una sola URI MongoDB de backend para todas las sesiones Basic Auth. La imagen parcheada usa `mongoexpress_evaluator_ro` con el rol exclusivo `mongoexpress_evaluator_readonly`. Tiene `find`, `collStats` y `listIndexes` sobre las cuatro colecciones de aplicación, `find` sobre cinco vistas y `listCollections` y `dbStats` en `db_test`. Sobre `db_test.system.views` tiene exclusivamente `find` para mostrar las cinco definiciones. El rol carece de acciones de escritura y privilegios sobre otras bases.

## PostgreSQL de referencia

La cuenta `graphql_reference_240537` puede conectar a `ecommerce`, leer `tb_users.id`, `tb_products.id/sku` y `tb_buyer_orders.id/seller_id/fulfillment_status`. Lectura de `tb_users.id` funcionó; `SELECT * FROM tb_users LIMIT 0` fue denegado por privilegios insuficientes. No tiene permisos para escribir datos ni consultar la columna de contraseña.

Las pruebas de inicio de sesión de `admin_nosql` y `usuario_consulta` desde Windows a través del túnel SSH están pendientes; los permisos efectivos se verificaron desde la cuenta administrativa del VPS.
