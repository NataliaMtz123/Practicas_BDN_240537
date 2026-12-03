# Evidencias técnicas de la arquitectura híbrida

> **Guía histórica.** Las instrucciones y conteos de esta guía preceden a la ampliación de datos y despliegue de mutaciones. Usa [GUIA_EVIDENCIAS_FINALES.md](GUIA_EVIDENCIAS_FINALES.md) como procedimiento vigente; en particular, las consultas actuales devuelven diez reseñas y diez seguimientos.

### Capturas del despliegue definitivo

1. En pgAdmin, actualiza el árbol de tablas de ecommerce y ejecuta el conteo de tablas y los conteos por tabla. Son cuatro tablas y 33 filas.
2. En Mongo Express, inicia sesión y abre db_test. Captura el listado de diez elementos. Abre col_logs. Para ver las cuatro denegaciones, usa el enlace nativo **Export JSON array** de vw_logs_denied. La pantalla de detalle de vistas de Mongo Express 1.0.2 puede redirigir debido a un comando no admitido sobre vistas.
3. En Apollo Sandbox, abre **Documentation → Root → Query**, ejecuta ExampleQuery y captura las tres reseñas. Para userAddresses utiliza solo la credencial de demostración del conjunto nuevo autorizada para el usuario 2. Oculta el encabezado Bearer.
4. Para el indicador 39, muestra una fila de [la verificación de producción](../auditoria/VERIFICACION_ETL_CUATRO_TABLAS_PRODUCCION.json) y una consulta que confirme seller_order_id en tb_buyer_orders junto con su seller_id. Las reseñas no acreditan compra y los envíos carecen de una entidad PostgreSQL independiente.

### Plan vigente de cuatro tablas

En producción, inicia sesión en pgAdmin y usa **Refresh** sobre Tables. Abre Query Tool en ecommerce y ejecuta `SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename;` y `SELECT count(*) FROM pg_tables WHERE schemaname='public';`. La evidencia actual debe mostrar las cuatro tablas y el total 4. Para Mongo Express, entra con la autenticación habitual en db_test y captura las tres colecciones nativas nuevas vacías y sus cuatro vistas, marcando auditoría y carga como pendientes. En Apollo Sandbox, abre una ventana privada para que no se restaure una pestaña anterior. Ejecuta ExampleQuery, con product_id y rating, e indica que en esta fase los resultados públicos todavía proceden del histórico.

En la prueba aislada captura el conteo de las cuatro tablas y las 33 filas desde PostgreSQL. Añade el manifiesto de cuatro tablas, los 20 documentos MongoDB y la salida de la segunda ejecución. Para un seguimiento, cruza seller_order_id con tb_buyer_orders.id y comprueba que seller_user_id coincide con seller_id. Para una reseña, captura verified_purchase en false y cruza producto y usuario por separado. La instrucción histórica de capturar diez tablas describe la ampliación anterior, no el resultado aceptado para el plan corregido.

### Evidencia nueva del ETL aislado

Para la fase de producción ya aplicada, entra a pgAdmin y abre `PostgreSQL - Xicode → Databases → ecommerce → Schemas → public → Tables`. Actualiza el árbol y captura las diez tablas. En Query Tool ejecuta consultas de conteo de las cuatro tablas iniciales y de las seis nuevas. Usa los conteos de la [auditoría](../auditoria/AUDITORIA_FINAL.md). Para las claves foráneas usa la consulta de `pg_constraint` del [script SQL](../postgresql/01_auditoria.sql) sin capturar salidas de correos o domicilios.

La navegación autenticada de Mongo Express sigue siendo manual: abre la URL pública, usa las credenciales actuales de Nginx y entra a `db_test`. Mientras el cambio de permisos esté pendiente, captura los datos históricos y etiqueta esa captura como tal. En Apollo Sandbox abre **Documentation → Root → Query** y ejecuta **ExampleQuery**. Hoy devuelve 11 reseñas históricas; conserva como evidencia separada el manifiesto de la prueba cruzada, cuyo destino es MongoDB aislado.

Muestra primero SQL con las tablas relacionadas y sus claves, luego las entradas del [manifiesto sin datos personales](../auditoria/MANIFIESTO_EXTRACCION.json) y finalmente el resultado de `--verify` descrito en [consistencia SQL–NoSQL](../auditoria/CONSISTENCIA_SQL_NOSQL.md). Para una reseña, cruza `review_id` con `tb_product_reviews.id` y comprueba el mismo comprador y producto en `tb_order_buyers` y `tb_order_items`. Captura la segunda carga con 20 entradas `unchanged`. Identifica estas capturas como **instancia aislada**, pues la URL pública todavía muestra el conjunto anterior.

En MongoDB, usa `db.getCollectionInfos()` para distinguir las cuatro entradas de tipo `collection` de las cinco de tipo `view`. Muestra `col_logs` filtrando por `source`, `operation` y `operation_status`; captura las dos filas de `vw_logs_denied` sin identificadores privados. Después de autorizar el despliegue, repite la navegación desde Mongo Express y la prueba GraphQL por HTTPS para obtener evidencias del conjunto activo.

Usa la [matriz provisional](../auditoria/MATRIZ_RUBRICA.md) para vincular cada captura con los indicadores del reporte existente. Las celdas «pendiente» requieren una prueba real antes de presentarse como cumplidas. En cada captura muestra fecha, servicio y resultado. Oculta credenciales, tokens, correos personales, contraseñas o hashes, cadenas de conexión, domicilios, teléfonos y los datos de otros proyectos del VPS.

| Evidencia | Navegación o comando | Resultado a mostrar | Indicadores del reporte |
|---|---|---|---|
| 01 Contenedores y 02 proyecto | `docker compose ls` y `docker ps --filter label=com.docker.compose.project=natalia-nosql` | Un proyecto, cinco contenedores, estado Up | 5, 6 |
| 03 Login, 04 conexión, 05 base y 06 tablas | [pgAdmin](https://xicode.site/pgadmin/browser/) → iniciar sesión → Server → PostgreSQL - Xicode → Databases → ecommerce → Schemas → public | Formulario nativo, servidor conectado, cuatro tablas; repetir con ambas cuentas autorizadas | 7, 8 |
| 07 usuarios, 08 productos y 09 órdenes originales | Ejecutar `postgresql/01_auditoria.sql` en la base recuperada, cuando exista | PK, FK y comprobaciones de origen sin datos personales. Pendiente de fuente | 7, 39 |
| 10 acceso y 11 colecciones | [Mongo Express](https://xicode.site/express/db/db_test/) con credencial existente → `db_test` | Desafío de acceso y vista de la base autenticada | 10, 14, 30 |
| 12 conteos, 13 direcciones, 14 reseñas y 15 seguimiento | `mongosh` en `db_test`; `countDocuments()` y consultas con proyección de campos públicos | 20, 11 y 13, con ejemplos que omitan datos privados | 30–33, 38 |
| 16 validadores | `db.getCollectionInfos({name:"product_reviews"})` y repetir para las otras dos | Esquema, campos obligatorios, tipos, `strict/error` | 35–37 |
| 17 índice simple, 18 compuesto, 19 único | `db.product_reviews.getIndexes()`; repetir para direcciones y envíos | `_id`, compuestos, restricciones de unicidad | 40, 42 |
| 20 cinco vistas y 21 resultados | `db.getCollectionInfos({type:"view"})`; `countDocuments()` en cada vista | Origen, pipeline y conteos 20, 11, 11, 1, 10 según el orden del informe | 41, 42 |
| 22 roles y 23 permisos | `db.getUsers()` y `db.getRoles({showPrivileges:true})`, más el plan de privilegios | Solo nombres y permisos. Los siete roles de aplicación están pendientes | 20–24 |
| 24 operaciones permitidas y 25 denegadas | En Sandbox probar `userAddresses` con y sin el permiso correcto | Resultado autorizado anonimizado, `UNAUTHENTICATED` y `FORBIDDEN` | 16, 26–29, 44 |
| 26 conexión externa | Usar el túnel señalado abajo y ejecutar `ping` y conteos autenticados | El cliente de Windows recibe 20, 11 y 13 sin publicar 27017 | 13, 17–19, 44 |
| 27 Apollo y 28 esquema | [Sandbox](https://xicode.site/graphql) → Documentation → Root → Query | Embed oficial, conexión, exactamente cuatro consultas, `ExampleQuery` válida | 11, 15, 48 |
| 29 reseñas, 30 filtro, 31 paginación, 32 domicilio | Ejecutar los ejemplos del [catálogo](../graphql/consultas.md) | 11 reseñas, producto 1, página 2 con cinco filas y acceso restringido | 42, 44, 48 |
| 33 seguimiento | POST JSON a `/graphql?version=1`, con `{ shipmentSummary(limit: 10) { _id total_shipments } }` | Agrupación real por estado | 41, 48 |
| 34 mutaciones y 35 auditoría | En entorno aislado autorizado, crear, leer, actualizar y desactivar un documento de prueba | Antes/después, permiso y evento automático real. Pendiente de implementación y autorización | 43, 45–48 |
| 36 persistencia y 37 HTTPS | `docker volume ls --filter label=com.docker.compose.project=natalia-nosql`, `docker inspect` con campos acotados, navegador HTTPS | Volúmenes y política de reinicio. Una prueba de recreación requiere autorización | 1, 12, 19, 49 |
| 38 consistencia y 39 referencia real | Ejecutar el comparador y capturar solo totales. Tras recibir la fuente, comprobar comprador, orden y producto o envío | Resultado de la auditoría actual. Evidencia positiva de identidad aún pendiente | 39 |
| 40 comprobación general | Repetir HTTPS en los tres enlaces y cotejar con `docker compose ls` | Disponibilidad, autenticación y un único proyecto | 1, 6, 8, 10, 11 |

### Túnel administrativo puntual

En una terminal, con la huella SSH verificada:

```powershell
ssh -N -o ExitOnForwardFailure=yes -L 127.0.0.1:37017:127.0.0.1:27017 ubuntu@148.113.247.81
```

En otra, utiliza un usuario MongoDB autorizado y permite que `mongosh` solicite la contraseña:

```powershell
mongosh "mongodb://127.0.0.1:37017/db_test" --username evaluador_lectura --authenticationDatabase db_test
```

```javascript
db.runCommand({ping: 1})
for (const n of ["user_addresses", "product_reviews", "sending_tracking"]) {
  print(n + ": " + db.getCollection(n).countDocuments())
}
```

La prueba ejecutada por Codex utilizó la cuenta técnica actual de GraphQL en un túnel privado equivalente. La variante con `evaluador_lectura` requiere sus credenciales existentes. Para una prueba administrativa separada, usar la cuenta autorizada con `--authenticationDatabase admin`. Cerrar el túnel al acabar con Ctrl+C. [Instalación oficial de mongosh](https://www.mongodb.com/docs/mongodb-shell/install/)
