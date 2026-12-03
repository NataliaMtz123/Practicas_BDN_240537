# Privilegios técnicos y funcionales

## Privilegios aplicados en el corte definitivo

El rastreo de Docker y los registros de autenticación atribuyó las conexiones adicionales de app_web a la validación temporal de GraphQL y a auditorías por túnel SSH. No se encontró un consumidor activo de app_movil. Las dos cuentas siguen habilitadas y conservan sus contraseñas.

| Cuenta o rol | Domicilios, reseñas y seguimiento | col_logs |
|---|---|---|
| app_web, bdn_graphql_reader | Lectura de las tres colecciones a través del servicio. Sin inserción, actualización ni borrado | Sin lectura ni escritura |
| app_movil, bdn_mobile_reader | Lectura de vw_public_reviews y vw_shipments_in_transit. Sin acceso directo a domicilios ni escrituras | Sin acceso |
| bdn_etl_runner, bdn_etl_writer | Lectura, inserción y actualización. Sin borrado | Solo inserción |
| bdn_graphql_auditor, bdn_graphql_audit_insert | Sin acceso | Solo inserción |
| evaluador_lectura, cuenta de Mongo Express | Lectura de colecciones y vistas autorizadas | Lectura de la colección y de vw_logs_denied |

Las pruebas autenticadas rechazaron la lectura y el borrado de logs por app_web. También rechazaron la modificación y el borrado de logs y la lectura de reseñas por la cuenta exclusiva de auditoría. Los roles funcionales de negocio detallados más abajo siguen siendo una propuesta, excepto el control público de reseñas y el permiso Bearer por titular que GraphQL aplica realmente. La autenticación individual de app_movil no se probó porque no se usó su contraseña; el alcance de su rol se verificó desde el catálogo.

## Estado en producción

GraphQL se autentica como `app_web`; Mongo Express, como `evaluador_lectura`. Los logs de MongoDB muestran 14 conexiones exitosas de `app_web` desde la IP actual de GraphQL, y otras dos desde una IP anterior de la red y su gateway sin atribución concluyente. No se encontró un consumidor verificable de `app_movil`; la ausencia de un registro reciente no prueba que esté sin uso.

Las dos cuentas con `readWrite` mantuvieron sus roles, usuarios y contraseñas. `readWrite` cubre las colecciones no reservadas de la base, incluida una futura `col_logs`; sumar un rol menor no quita esos permisos. El respaldo privado contiene roles y privilegios efectivos. No hay prueba productiva de los siete roles funcionales ni un cambio de privilegios aplicado. [Roles incorporados](https://www.mongodb.com/docs/manual/reference/built-in-roles/?deployment-type=self) · [Reglas de autorización](https://www.mongodb.com/docs/manual/core/authorization/)

| Identidad | Alcance preparado | Restricciones |
|---|---|---|
| Lector SQL del ETL | SELECT sobre tablas relacionales usadas por la extracción | Sin DDL ni DML; transacción de solo lectura |
| `bdn_etl_writer` | Metadatos de colecciones, lectura e inserción/actualización de tres colecciones y únicamente inserción en `col_logs` | Sin borrado, cambio de validadores, administración ni edición de auditoría |
| `bdn_graphql_audit_insert` | Inserción en `col_logs` | Sin lectura ni actualización de logs |
| Cuenta de lectura GraphQL | Lectura acotada a los orígenes canónicos y las consultas heredadas activas | Sin escritura; los permisos de aplicación validan el acceso al domicilio |
| Mongo Express | Cuenta de lectura ya existente y Basic Auth en Nginx | Mantener modo de solo lectura; la interfaz no concede permisos del motor |

`07_roles_etl.js` prepara los dos roles nativos nuevos. Se probaron en la instancia aislada con cuentas de prueba. En producción, `app_web` y `app_movil` tienen permisos amplios `readWrite` sobre `db_test`. Esas cuentas podrían modificar `col_logs` si se creara antes de acotar sus privilegios. MongoDB no resta permisos a un rol heredado mediante un rol adicional. Antes de activar las colecciones, autorizar el reemplazo de permisos amplios por permisos explícitos tras comprobar consumidores. Conservar la cuenta y su contraseña; exportar los roles previos para revertir la asignación.

| Rol de negocio | Política prevista |
|---|---|
| superadmin | Administración funcional y lectura de auditoría, sin equivalencia automática con `root` |
| admin | Operaciones funcionales autorizadas, sin edición de auditoría |
| seller | Solo órdenes y reseñas de sus productos y envíos permitidos |
| buyer | Solo domicilios y reseñas propios, con validación de compra y orden |
| support | Proyección mínima de seguimiento y transiciones autorizadas |
| common | Información pública autorizada, sin escritura |
| not_registered | Consultas públicas de reseñas, sin acceso a domicilios |

El modo ETL prueba acceso público y alcance Bearer de comprador. La asignación de los siete roles de negocio y sus pruebas completas siguen pendientes. Los permisos históricos Bearer se guardan aparte de `GRAPHQL_ETL_ADDRESS_GRANTS`. Un ID numérico igual en ambos conjuntos no transfiere una autorización.
