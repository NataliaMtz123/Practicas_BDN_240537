# Auditoría de integridad — MongoDB `db_test`

**Proyecto:** Manual VPS — Bases de Datos NoSQL  
**Estudiante:** Ingrid Natalia Martínez Carrasco — Matrícula 240537  
**Asignatura:** Optativa I. Bases de Datos en la Nube  
**Docente:** M.T.I. Marco A. Ramírez Hernández  
**Universidad:** Universidad Tecnológica de Xicotepec de Juárez  
**Fecha de referencia:** 2 de diciembre de 2026

---

## 1. Resumen ejecutivo

Se realizó una auditoría de integridad sobre la base de datos `db_test` desplegada en un VPS Ubuntu 24.04 LTS con MongoDB 7.0.48 en contenedor Docker. La auditoría comparó los documentos originales con los documentos recuperados a partir de un respaldo, verificó la estructura de colecciones, validadores, índices y vistas, y comprobó la operación de los servicios publicados mediante Nginx y HTTPS.

### Resultado global

| Indicador | Resultado |
|---|---|
| Documentos originales | 44 |
| Documentos recuperados | 44 |
| Documentos idénticos | 44 |
| Documentos diferentes | 0 |
| Documentos perdidos | 0 |
| Documentos adicionales en la comparación original con producción | 0 |
| Coincidencia en las comparaciones realizadas | 100 % |
| Colecciones válidas | 3 |
| Validadores JSON Schema | 3 |
| Índices verificados | 9 |
| Vistas funcionales | 5 |
| Errores de validación | 0 |
| Inconsistencias internas `order_id` / `user_id` | 0 en 35 registros analizados |
| Órdenes distintas comprobadas | 11 |
| Autenticación administrativa | Correcta |
| Sincronización de contraseña administrativa con `.env` | Comprobada |
| Restauración del respaldo final | Exitosa, 0 errores |
| Contenedor temporal de auditoría | Eliminado |
| Contenedores de producción activos | 3 |
| Certificados HTTPS | Funcionales |
| Renovación de certificados | Comprobada mediante simulación |
| Puertos directos de MongoDB y GraphQL | Protegidos |
| Mongo Express | Disponible mediante HTTPS |

> Este informe documenta resultados puntuales de una auditoría técnica. **No constituye una certificación absoluta de seguridad.**

---

## 2. Alcance

### Incluido

- Base de datos `db_test` y sus tres colecciones auditadas.
- Vistas, índices y validadores asociados.
- Comparación de documentos originales y recuperados.
- Comprobación de consistencia interna entre `order_id` y `user_id`.
- Procedimiento de respaldo y restauración en un contenedor temporal aislado.
- Verificación de autenticación administrativa y sincronización con `.env`.
- Estado de contenedores, puertos, certificados HTTPS y renovación.
- Revisión de exposición de servicios.

### Excluido o no verificable

- Bases de datos MySQL referenciadas externamente: no fue posible verificarlas por falta de acceso autorizado.
- La extensión local PostgreSQL/pgAdmin se agregó después de la auditoría y no forma parte del alcance verificado.
- Contenido completo de los validadores JSON Schema: las definiciones no estaban disponibles en los archivos fuente descargados.
- Certificación formal de seguridad, pruebas de penetración y análisis de vulnerabilidades externas.
- Rotación efectiva de credenciales: continúa pendiente.

---

## 3. Entorno auditado

| Componente | Detalle |
|---|---|
| Sistema operativo | Ubuntu 24.04 LTS |
| MongoDB | 7.0.48 |
| Mongo Express | 1.0.2 |
| Node.js | 22 |
| API | Express + GraphQL |
| Orquestación | Docker Compose |
| Proyecto | `natalia-nosql` |
| Base de datos | `db_test` |
| Red interna | `nosql_net` |
| Volumen | `mongodb_data` |
| Firewall | UFW |
| Proxy inverso | Nginx |
| Certificados | Let's Encrypt / Certbot |

### Contenedores

| Contenedor | Puerto local | Estado |
|---|---:|---|
| `natalia-nosql-mongodb-1` | 27017 | Activo |
| `natalia-nosql-mongo-express-1` | 8081 | Activo |
| `natalia-nosql-graphql-1` | 4000 | Activo |

Los tres puertos se publican en `127.0.0.1`. La política de reinicio es `unless-stopped`.

---

## 4. Metodología

### 4.1. Obtención de evidencia

1. Se identificaron las colecciones, vistas e índices de `db_test` mediante consultas administrativas autenticadas.
2. Se generó un respaldo lógico con `mongodump` en formato `.archive`.
3. Se calculó y verificó la huella SHA256 del respaldo final.
4. Se creó un contenedor temporal aislado para restaurar el respaldo sin alterar producción.
5. Se restauró con `mongorestore` y se comparó el contenido recuperado contra el contenido original.
6. Se eliminó el contenedor temporal al finalizar y se conservaron los respaldos permanentes.

### 4.2. Comparación mediante JSON extendido

La comparación se realizó utilizando la representación de **JSON extendido de MongoDB (EJSON)**, que preserva tipos BSON que JSON estándar no distingue, por ejemplo:

- `ObjectId` frente a cadena.
- `Int32` frente a `Int64` o `Double`.
- `Date` frente a cadena ISO.
- `Decimal128`, `Binary`, `Boolean` y valores `null`.

El procedimiento lógico aplicado fue:

1. Exportar cada documento en formato EJSON canónico.
2. Ordenar los documentos por `_id` para obtener una secuencia estable.
3. Comparar el conjunto de identificadores `_id` para detectar documentos perdidos o adicionales.
4. Comparar campo por campo los valores y tipos BSON de cada documento con el mismo `_id`.
5. Registrar diferencias por colección y por campo.
6. Confirmar que no existieran documentos duplicados ni faltantes.

Este método evita falsos negativos que ocurrirían si se comparara únicamente texto JSON sin información de tipos.

### 4.3. Comprobación de consistencia interna

Se analizaron los registros que contienen simultáneamente `order_id` y `user_id`. Para cada registro se verificó que la relación lógica entre ambos campos fuera consistente dentro de la colección y entre colecciones relacionadas.

Resultado:

- 35 registros analizados.
- 11 órdenes distintas.
- 0 inconsistencias detectadas.

La comprobación es interna al conjunto de datos auditado; no valida las bases externas MySQL ni la extensión local PostgreSQL.

---

## 5. Resultados por colección

### 5.1. Conteo de documentos

| Colección | Documentos |
|---|---:|
| `user_addresses` | 20 |
| `product_reviews` | 11 |
| `sending_tracking` | 13 |
| **Total** | **44** |

### 5.2. Comparación original contra recuperado

| Colección | Originales | Recuperados | Idénticos | Diferentes | Perdidos | Adicionales |
|---|---:|---:|---:|---:|---:|---:|
| `user_addresses` | 20 | 20 | 20 | 0 | 0 | 0 |
| `product_reviews` | 11 | 11 | 11 | 0 | 0 | 0 |
| `sending_tracking` | 13 | 13 | 13 | 0 | 0 | 0 |
| **Total** | **44** | **44** | **44** | **0** | **0** | **0** |

Coincidencia: **100 %** en las comparaciones realizadas.

### 5.3. Vistas

| Vista | Resultados | Estado |
|---|---:|---|
| `bdn240537_review_summary` | 11 | Funcional |
| `bdn240537_active_reviews` | 11 | Funcional |
| `bdn240537_shipment_summary` | 1 | Funcional |
| `bdn240537_active_addresses` | 20 | Funcional |
| `bdn240537_tracking_by_order` | 10 | Funcional |

La vista `bdn240537_shipment_summary` reportó 13 envíos con estado `delivered`.

### 5.4. Índices

| Colección | Índices |
|---|---|
| `user_addresses` | `_id_`, `user_id_1_kind_1_deleted_at_1` |
| `product_reviews` | `_id_`, `user_id_1_order_id_1_product_id_1` (único), `product_id_1_deleted_at_1` |
| `sending_tracking` | `_id_`, `seller_user_id_1_shipment_status_1`, `postgres_shipment_id_1` (único), `user_id_1_order_id_1` |

Total: **9 índices**.

### 5.5. Validadores

- Las tres colecciones cuentan con validadores JSON Schema en modo `strict`.
- Los 44 documentos cumplen las validaciones realizadas.
- Errores de validación detectados: **0**.

Las definiciones completas de los validadores no estaban disponibles en los archivos fuente descargados; por ello no se reproducen en este informe. Deben consultarse directamente en producción con las herramientas administrativas correspondientes.

---

## 6. Autenticación y credenciales

Se comprobó:

- Autenticación administrativa correcta contra MongoDB.
- Sincronización de la contraseña administrativa con el archivo `.env` del servidor.
- Acceso de Mongo Express mediante un usuario de solo lectura.
- Operación de GraphQL con un usuario de aplicación restringido a `db_test`.

Por seguridad, este informe **no reproduce contraseñas, cadenas de conexión ni tokens**. La ubicación de la configuración sensible es el archivo `.env` del VPS, excluido del repositorio.

### Rotación pendiente

La rotación de todas las credenciales que estuvieron expuestas continúa pendiente. Se recomienda realizarla antes de considerar el entorno definitivamente asegurado.

---

## 7. Restauración y compatibilidad

### 7.1. Respaldo final

- Nombre: `BDN-Mongo-db_test-FINAL-2026-12-02.archive`.
- Tamaño aproximado: 60 KB.
- Permisos: `600`.
- SHA256: `f8c583c592a9535769ba120012e43bd96b7f07fa8d668e60eb54bd6f0bd774de`.
- Ubicación: `/home/ubuntu/backups_db/`.

### 7.2. Restauración

La restauración del respaldo final se realizó en un contenedor temporal aislado y finalizó correctamente:

- 44 documentos recuperados.
- 5 vistas recuperadas.
- 0 errores de restauración.
- 100 % de coincidencia respecto de los documentos originales comparados.

### 7.3. Advertencia de compatibilidad

La restauración original presentó una advertencia de compatibilidad entre **MongoDB 8.0.34** (herramientas utilizadas) y **MongoDB 7.0.48** (servidor de destino). A pesar de la advertencia, los 44 documentos se recuperaron correctamente y las comparaciones no mostraron diferencias.

Se recomienda alinear las versiones de las herramientas de MongoDB Database Tools con la versión del servidor para evitar advertencias futuras.

### 7.4. Limpieza

El contenedor temporal de auditoría fue eliminado después de las verificaciones. Los respaldos permanentes se conservaron en `/home/ubuntu/backups_db/` con permisos restringidos.

---

## 8. Servicios, puertos y HTTPS

| Verificación | Resultado |
|---|---|
| Contenedores de producción activos | 3 |
| MongoDB expuesto directamente a Internet | No |
| GraphQL accesible por puerto directo | No; solo local y mediante Nginx |
| Mongo Express accesible directamente | Solo local; publicación mediante HTTPS |
| Certificado HTTPS de Mongo Express | Funcional |
| Certificado HTTPS de GraphQL | Funcional |
| Renovación automática | Comprobada mediante simulación |
| Redirección HTTP a HTTPS en Mongo Express | Verificada |

### Endpoints documentados

- Mongo Express original: `http://xicode.site:8081/db/db_test/` — redirección a HTTPS.
- Mongo Express seguro: `https://mongo240537.148-113-247-81.sslip.io/db/db_test/`.
- GraphQL: `https://graphql240537.148-113-247-81.sslip.io/graphql`.

La disponibilidad depende del VPS, la conectividad, el DNS y la renovación de certificados; no se garantiza disponibilidad absoluta.

---

## 9. Hallazgos y riesgos

| Nivel | Hallazgo | Recomendación |
|---|---|---|
| Alto | Credenciales que estuvieron expuestas no han sido rotadas | Rotar todas las contraseñas y tokens; verificar `.env` y usuarios de MongoDB |
| Medio | Mongo Express reutiliza `MONGO_ROOT_USER` y `MONGO_ROOT_PASSWORD` para autenticación básica | Separar credenciales web de las credenciales de base de datos |
| Medio | Las consultas históricas `productos` y `productosPrueba` no aplican límite ni proyección | Aplicar límites y proyecciones, o restringir su uso |
| Medio | Las definiciones completas de los validadores no están documentadas | Exportar y versionar los validadores en documentación controlada |
| Bajo | Advertencia de compatibilidad de herramientas MongoDB 8.0.34 con servidor 7.0.48 | Alinear versiones de Database Tools |
| Bajo | Dependencia de certificados y DNS para disponibilidad | Monitorear renovación y resolución DNS |
| Informativo | Referencias externas MySQL y extensión PostgreSQL no verificadas | Documentar como pendiente o solicitar acceso autorizado |

---

## 10. Limitaciones

- La auditoría se centró en `db_test`; no cubre la totalidad de usuarios, roles y configuraciones del servidor.
- El respaldo de `db_test` no incluye necesariamente todos los usuarios, roles y configuraciones del servidor.
- No se verificaron las bases MySQL ni la extensión local PostgreSQL por falta de acceso autorizado.
- No se realizaron pruebas de penetración ni análisis formal de vulnerabilidades.
- Los resultados corresponden al momento de la auditoría y pueden cambiar con el tiempo.
- No se reproduce información confidencial en este documento.

---

## 11. Conclusión

La auditoría confirmó la integridad de los 44 documentos comparados, la consistencia de las tres colecciones, la existencia de nueve índices, cinco vistas funcionales y tres validadores JSON Schema en modo `strict`. La restauración del respaldo final recuperó la totalidad de documentos y vistas con cero errores y 100 % de coincidencia en las comparaciones realizadas.

También se verificó la operación de los tres contenedores de producción, la protección de los puertos directos y la disponibilidad de los servicios mediante HTTPS. Persisten riesgos y tareas pendientes, principalmente la rotación de credenciales, la separación de credenciales de autenticación básica y la documentación completa de los validadores.

El entorno queda documentado para revisión académica y técnica, sin que este informe constituya una certificación absoluta de seguridad.
