# Matriz de roles, propiedad y privilegios

La guía oficial, fase C (p. 5), distingue la identidad de negocio, el JWT y las cuentas técnicas de conexión. Las rutas se definen en `api/src/routes/`; la propiedad se verifica en los servicios. Esta tabla resume las reglas observables en el código y las pruebas, no concede permisos de base de datos al usuario de negocio.

Las [identidades académicas vigentes](../../README.md#cuentas-académicas-de-prueba) usan `@xicode.com`. Para demostrar propiedad, compara las operaciones de `seller1@xicode.com` y `seller2@xicode.com` sobre pedidos distintos, o las de `buyer1@xicode.com` y `buyer2@xicode.com` sobre recursos propios y ajenos.

| Capacidad | not_registered | common | buyer | seller | support | admin | superadmin |
|---|---|---|---|---|---|---|---|
| Login y registro público | Login; registro solo con rol público permitido | Login | Login | Login | Login | Login | Login |
| Catálogo, categorías y reseñas públicas | GET permitido según recurso | GET | GET | GET | GET | GET | GET |
| Perfil y recursos propios | Sin identidad; solo rutas públicas | Perfil/domicilios/carrito propios; puede comprar y reseñar | Perfil/domicilios/carrito/wishlist/pedidos propios | Perfil propio; recursos de vendedor asignados | Lectura operativa según servicio | Propios y administración permitida | Propios y administración total |
| Usuarios | Sin acceso privado | No administra cuentas ni roles | No administra cuentas ni roles | No administra cuentas ni roles | No administra cuentas ni roles | Lista/alta/cambio/baja lógica; restricciones sobre superadmin | Administración de usuarios y roles |
| Productos | GET público | GET | GET | Crear/editar/desactivar los propios | Lectura operativa | Crear/editar/desactivar | Administración total |
| Pedidos y partidas | Sin acceso privado | Solo propios | Solo propios | Solo pedidos con partidas de sus productos | Lectura y operación de soporte según acción | Gestión administrativa | Gestión total |
| Pagos, envíos, cancelaciones y devoluciones | Sin acceso privado | Solo recursos propios y acciones permitidas | Solo recursos propios y acciones permitidas | Recursos relacionados con productos/pedidos asignados | Lectura y actualizaciones de estado explícitamente autorizadas | Gestión según ruta | Gestión total |
| Domicilios y reseñas MongoDB | Sin acceso privado | Propios; reseñas públicas | Propios; reseñas de comprador | Reseñas relacionadas, sin modificar reseñas ajenas | Moderación/lectura de soporte donde el servicio lo permite | Moderación | Moderación total |
| Seguimientos MongoDB | Sin acceso privado | Pedidos propios | Pedidos propios | Pedidos con partidas propias | Lectura/operación de soporte | Gestión | Gestión total |
| Auditoría `tb_logs` / `col_logs` | Sin acceso | Sin acceso | Sin acceso | Sin acceso | Solo lectura operativa | Solo lectura operativa | Solo lectura operativa |
| Simulación masiva | Denegada | Denegada | Denegada | Denegada | Denegada | Denegada | Solo este rol puede crear trabajos |
| Reconciliación híbrida | Sin acceso | Sin acceso a trabajos ajenos | Propia/según operación | Solo registros vinculados | Lectura operativa | Operación autorizada | Operación total |

## Identidades y comprobaciones

- La evidencia de casos del 8 de diciembre registra los actores `superadmin`, `admin`, `seller1`, `seller2`, `buyer1`, `buyer2`, `common`, `support` y `anonimo`. Es una ejecución del runner HTTP y GraphQL, no una sesión de Swagger Try it out. Los dos compradores y vendedores acreditan comparaciones entre identidades del mismo rol. Fuente: [`casos-academicos-ampliado.json`](../evidencias/validacion-u3/casos-academicos-ampliado.json).
- Provisionamiento temporal autorizado: se crearon cuatro identidades academicas `superadmin` mediante `sp_registrar_usuario`, bcrypt y el login no-superuser `u3_api`. IDs 16439 (simulacion masiva), 16640 (prevalidacion batch-size sin job), 16641 (smoke/replay) y 16642 (smoke directo final) quedaron inactivos, con `token_version=1`, baja auditada y JWT rechazados. Evidencias: simulacion masiva, replay inicial, smoke directo y correlacion final en `../evidencias/validacion-u3/`. No se conservaron credenciales.
- El caso AU-06 comprueba denegación entre dos vendedores; AU-07 comprueba lectura de soporte y rechazo de escritura; AU-05 y SIM-05 comprueban denegaciones de cambio de privilegios y simulación. La cuenta temporal no obtuvo privilegios PostgreSQL ni MongoDB.

## Cuentas técnicas

| Cuenta/rol de conexión | Uso | Límite observado/documentado | Evidencia |
|---|---|---|---|
| PostgreSQL `u3_api` / grupos `u3_api_rw` | REST U3 | LOGIN no-superuser; los permisos de auditoría son de columna y la API no administra migraciones | `sql/roles/010_db_roles.sql`, `../evidencias/validacion-u3/privilegios-runtime.txt` |
| PostgreSQL `u3_graphql` | Consultas GraphQL | Lectura de referencias; no comparte la cuenta general REST | `sql/roles/010_db_roles.sql` y configuración GraphQL |
| PostgreSQL `u3_auditor` | Consultas de auditoría | Lectura de bitácoras | `sql/roles/010_db_roles.sql` |
| MongoDB `u3_api` | REST U3 | Escritura de colecciones funcionales y append/consulta autorizada de logs | `mongodb/00_roles.js` |
| MongoDB `u3_graphql` | GraphQL U3 | Lecturas funcionales y escritura permitida por resolver; append autorizado de logs | `mongodb/00_roles.js` |
| MongoDB `u3_auditor` | Auditoría | Lectura de `col_logs` y vista de denegaciones | `mongodb/00_roles.js` |

La comprobación dinámica de todos los privilegios administrativos web y de cada acción de cada rol sigue vinculada a la matriz de cumplimiento. Los casos de API existentes son automatizados; las capturas solicitadas desde Swagger permanecen pendientes.

## Operaciones comerciales del contrato REST actualizado

| Capacidad | Acceso anónimo | Roles con escritura | Control aplicado |
|---|---|---|---|
| `GET /products/{id}/providers` | Permitido; solo asociaciones activas | Ninguno | No devuelve proveedores inactivos |
| `POST/PATCH/DELETE /products/{id}/providers[/{providerId}]` | 401 | `admin`, `superadmin` | Seller relacionado debe estar activo; no permite dos Owners activos ni desactivar al único Owner |
| `GET /products/{id}/categories` | Permitido | Ninguno | Solo asociaciones activas |
| `PUT/DELETE /products/{id}/categories/{categoryId}` | 401 | Seller propietario, `admin`, `superadmin` | Existencia/estado de producto y categoría; baja lógica |
| `GET /payment-method-types`, `/payment-methods` | Permitido | Ninguno | Catálogos de lectura |
| `POST/PATCH/DELETE /payment-method-types`, `/payment-methods` | 401 | `admin`, `superadmin` | Zod estricto, lista blanca de columnas, auditoría y baja lógica |
| `GET /orders/{id}/payments`, `GET /payments/{id}/transactions` | 401 | Buyer propietario, seller relacionado y roles operativos según servicio | Reutiliza control de propiedad de pedidos/pagos; transacciones solo lectura |
| `PATCH /resources/users/{userId}/payment-methods/{id}` | 401 | Propietario, `admin`, `superadmin` | Solo etiqueta/método predeterminado; transacción SQL; no acepta referencia del proveedor |
| `GET /hybrid/consistency` | 401 | `admin`, `superadmin`, `support` | Solo resumen de referencias; sin mutaciones ni identificadores personales |

Estas rutas y schemas se verificaron en la suite local y su contrato exportado. La ejecución autenticada con persistencia en VPS y las capturas Try it out continúan pendientes; no se atribuyen a la prueba automatizada.
