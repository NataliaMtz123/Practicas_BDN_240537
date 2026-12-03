# Matriz provisional de cumplimiento (56 indicadores)

La lista oficial independiente `Lista_Verificacion_Unidad_2_NoSQL.pdf` no se encontró. Esta matriz utiliza provisionalmente los indicadores y pesos indicados en la solicitud; no es una calificación oficial. El criterio por indicador es binario. Las capturas académicas y la conexión externa mongosh desde Windows siguen pendientes.

**Verificación posterior:** la imagen parcheada de Mongo Express está activa. Se comprobaron la autenticación, el catálogo de diez elementos, las nueve rutas de datos y los recursos CSS/JS. Los indicadores correspondientes ya tenían su puntuación asignada. [Informe del incidente](INCIDENTE_MONGO_EXPRESS_20261203.md)

| N.º | Indicador | Máx. | Evidencia observada | Estado | Acreditados | Observaciones |
|---:|---|---:|---|---|---:|---|
| 1 | VPS funcional y accesible desde Internet | 2 | SSH, Nginx, enlaces HTTPS | CUMPLE | 2 | Producción comprobada |
| 2 | Sistema operativo, IP/dominio y recursos | 2 | Ubuntu 24.04.5, 4 vCPU, 7.6 GiB RAM, 72 GiB disco; `xicode.site` | CUMPLE | 2 | Proveedor no verificado |
| 3 | Cuentas personales de los integrantes | 2 | Existencia de cuentas Linux observada | PENDIENTE DE VERIFICACIÓN | 0 | Falta validar asignaciones y accesos personales con integrantes |
| 4 | Permisos y administración del sistema | 2 | Grupos/permisos del usuario de despliegue | PENDIENTE DE VERIFICACIÓN | 0 | Falta evidencia individual |
| 5 | Docker Engine y Compose funcionales | 2 | Docker 29.9.1, Compose 5.6.0, `config -q` | CUMPLE | 2 | Configuración validada |
| 6 | Un proyecto Compose con servicios separados | 2 | Cinco contenedores con etiqueta `natalia-nosql` | CUMPLE | 2 | PostgreSQL, pgAdmin, MongoDB, Express, GraphQL |
| 7 | PostgreSQL de Unidad 1 conservado | 2 | 4 tablas y 33 filas en producción | CUMPLE | 2 | Sin DDL/DML de negocio en esta etapa |
| 8 | pgAdmin Web conservado | 2 | Endpoint HTTPS devuelve redirección de autenticación | CUMPLE | 2 | Captura de sesión iniciada pendiente |
| 9 | MongoDB estable inicializado | 2 | MongoDB 7.0.48, autenticación, datos y validadores | CUMPLE | 2 | Conexión interna comprobada |
| 10 | Mongo Express inicializado | 2 | Catálogo y nueve rutas verificadas por HTTPS autenticado | CUMPLE | 2 | Cinco definiciones de `system.views` verificadas por loopback |
| 11 | GraphQL desplegado y documentado | 2 | API activa, Sandbox, catálogo y mutaciones | CUMPLE | 2 | Recreación exclusiva de GraphQL |
| 12 | Redes, volúmenes, entorno y salud | 2 | Compose válido, red/volúmenes, cinco contenedores activos | CUMPLE | 2 | No hay healthcheck Compose definido; estado activo comprobado |
| 13 | Puerto MongoDB válido y documentado | 2 | MongoDB enlazado a `127.0.0.1:27017` | CUMPLE | 2 | No se publica el puerto directo |
| 14 | Mongo Express Web protegido | 2 | Nginx HTTPS y autenticación (401 anónimo) | CUMPLE | 2 | Reglas compartidas de otros proyectos no se tocaron |
| 15 | GraphQL accesible desde cliente remoto | 2 | Consultas HTTPS reales en ambos endpoints | CUMPLE | 2 | Respuestas actuales verificadas |
| 16 | Autenticación MongoDB y acceso autorizado | 2 | Roles de lectura/escritura y pruebas código 13 | CUMPLE | 2 | Contraseñas no expuestas |
| 17 | mongosh remoto con cuenta administradora | 2 | `admin_nosql` posee rol `root` en `admin` | PENDIENTE DE VERIFICACIÓN | 0 | Falta ejecutar desde Windows por túnel SSH |
| 18 | mongosh remoto con privilegios limitados | 2 | Roles efectivos limitados a dos vistas públicas | PENDIENTE DE VERIFICACIÓN | 0 | Falta sesión real desde Windows y captura |
| 19 | Firewall y exposición restringida | 2 | MongoDB/PostgreSQL/GraphQL en loopback; UFW activo | CUMPLE | 2 | Se observaron puertos compartidos; no se modificaron |
| 20 | Siete roles E-Commerce | 2 | Seis roles con grant y anónimo sin token | CUMPLE | 2 | `not_registered` no usa cuenta |
| 21 | Estrategia de roles MongoDB y aplicación | 2 | Separación entre grants GraphQL y roles nativos | CUMPLE | 2 | Privilegios nativos de alcance mínimo |
| 22 | Matriz de privilegios | 2 | `auditoria/MATRIZ_PRIVILEGIOS.md` | CUMPLE | 2 | Incluye pruebas y límites |
| 23 | Cuenta para cada rol | 2 | Grants temporales para seis roles; anónimo sin cuenta | CUMPLE | 2 | Tokens no versionados |
| 24 | Asignación correcta de roles | 2 | Consultas/mutaciones positivas y denegadas | CUMPLE | 2 | Seller 4, buyer 6, admin y superadmin comprobados |
| 25 | Operaciones de superadmin y admin | 2 | Lectura y CREATE/DELETE temporales autorizados | CUMPLE | 2 | Identidades temporales con vencimiento |
| 26 | Restricciones de seller | 2 | Orden propia permitida; orden de otro vendedor denegada | CUMPLE | 2 | CREATE/UPDATE/DELETE probados |
| 27 | Restricciones de buyer | 1 | CRUD propio; titular ajeno denegado | CUMPLE | 1 | Propiedad comprobada |
| 28 | Restricciones de support y common | 1 | Lecturas acotadas; domicilio y escritura denegados | CUMPLE | 1 | Roles de solo lectura |
| 29 | Restricciones de not_registered | 2 | Reseñas públicas sí; domicilio/mutación no | CUMPLE | 2 | Mutación devuelve `UNAUTHENTICATED` |
| 30 | Base de datos E-Commerce MongoDB | 1 | Catálogo `db_test` verificado | CUMPLE | 1 | Exactamente 10 elementos |
| 31 | Colección `col_users_adress` | 1 | Conteo 10 y validador estricto | CUMPLE | 1 | 10 referencias a usuarios |
| 32 | Colección `col_products_reviews` | 1 | Conteo 10 y validador estricto | CUMPLE | 1 | Todas `verified_purchase:false` |
| 33 | Colección `col_shipment_tracking` | 1 | Conteo 10 y validador estricto | CUMPLE | 1 | Sin orden 10 cancelada |
| 34 | `col_logs` y campos de trazabilidad | 2 | 427 eventos; 355 GraphQL; IP verificada en 5 eventos | CUMPLE | 2 | 350 eventos GraphQL sin IP verificable, guardados como null |
| 35 | JSON Schema de domicilios | 2 | Documentos válidos; incompleto rechazado 121 | CUMPLE | 2 | `strict/error` |
| 36 | JSON Schema de reseñas | 2 | Documentos válidos; incompleto rechazado 121 | CUMPLE | 2 | `strict/error` |
| 37 | JSON Schema de seguimientos | 2 | Documentos válidos; incompleto rechazado 121 | CUMPLE | 2 | Paquete/simulación opcionales |
| 38 | Diez documentos por colección funcional | 2 | 10 domicilios, 10 reseñas, 10 seguimientos | CUMPLE | 2 | 30 documentos funcionales |
| 39 | Consistencia SQL–NoSQL | 2 | 60 referencias, 60 válidas, 0 inválidas | CUMPLE | 2 | Incluye vendedor y estado de orden |
| 40 | Índices justificados | 1 | Índices inspeccionados | CUMPLE | 1 | Sin índices redundantes nuevos |
| 41 | Cinco vistas MongoDB | 1 | Cinco vistas consultadas por HTTPS y cinco definiciones en `system.views` por loopback | CUMPLE | 1 | `vw_seller_reviews` devuelve cero filas |
| 42 | Consultas optimizadas y consistentes | 2 | `executionStats` seleccionó tres índices | CUMPLE | 2 | 1 clave/1 documento para un resultado |
| 43 | CREATE autorizado y persistencia | 2 | CREATE real en tres tipos y READ posterior | CUMPLE | 2 | Documentos temporales eliminados |
| 44 | READ con filtros/proyección | 2 | Consultas por producto, páginas, titular y tracking | CUMPLE | 2 | Cinco páginas reales |
| 45 | UPDATE con antes y después | 2 | UPDATE real en tres tipos y auditoría | CUMPLE | 2 | Sin cambiar estados SQL |
| 46 | DELETE autorizado y verificación | 2 | DELETE temporal y comprobación posterior | CUMPLE | 2 | Conteos funcionales conservados |
| 47 | `col_logs` con trazabilidad real | 2 | CRUD, lecturas, ETL y denegaciones automáticas | CUMPLE | 2 | Sin auditoría integral de mongosh/Express |
| 48 | GraphQL con consultas y mutaciones | 2 | Introspección, cuatro queries y nueve mutaciones | CUMPLE | 2 | `mutationType` activo |
| 49 | Persistencia después del reinicio | 2 | Comparación antes/después; mismos 3 volúmenes, tablas, documentos, roles, validadores, índices y pipelines | CUMPLE | 2 | Reinicio autorizado solo para el proyecto `natalia-nosql`; véase el informe de persistencia |
| 50 | Portada formal del equipo | 1 | Información académica disponible | PENDIENTE DE VERIFICACIÓN | 0 | Integración en PDF final pendiente |
| 51 | Índice congruente | 1 | Manual técnico no finalizado como PDF | PENDIENTE DE VERIFICACIÓN | 0 | Integración final pendiente |
| 52 | Descripción, arquitectura y tecnologías | 1 | README/arquitectura local actualizados | PENDIENTE DE VERIFICACIÓN | 0 | Falta integrar en manual final |
| 53 | Procedimientos, diagramas y capturas | 2 | Guía de evidencias preparada | PENDIENTE DE VERIFICACIÓN | 0 | Capturas personales no integradas |
| 54 | Conclusiones del equipo | 1 | No se redactaron conclusiones colectivas | PENDIENTE DE VERIFICACIÓN | 0 | Requiere participación del equipo |
| 55 | Rama y archivos entregables | 2 | Rama correcta; scripts y estructura requeridos | CUMPLE | 2 | Cambios locales sin publicar |
| 56 | Merge y ausencia de secretos | 2 | Publicación Git excluida | PENDIENTE DE VERIFICACIÓN | 0 | Escaneo final y merge no efectuados |

## Puntuación provisional

| Apartado | Indicadores | Máximo | Acreditado | Pendiente |
|---|---|---:|---:|---:|
| A. VPS | 1–4 | 8 | 4 | 4 |
| B. Docker | 5–12 | 16 | 16 | 0 |
| C. Puertos y conexiones remotas | 13–19 | 14 | 10 | 4 |
| D. Roles y privilegios | 20–29 | 18 | 18 | 0 |
| E. MongoDB, Schemas, índices y vistas | 30–42 | 20 | 20 | 0 |
| F. CRUD, GraphQL y trazabilidad | 43–49 | 14 | 14 | 0 |
| G. Manual y GitHub | 50–56 | 10 | 2 | 8 |
| **Total** | **1–56** | **100** | **84** | **16** |

Estimación provisional: **84/100 = 8.4/10 y 84 %**. No representa una calificación del docente y puede cambiar al cotejar la lista oficial. El criterio crítico 2 (autenticación y persistencia tras reinicio) está comprobado; el criterio crítico 7 sigue pendiente de ejecutar mongosh desde Windows.

La suma de las 56 filas da 46 indicadores acreditados y 10 pendientes. Los indicadores 3–4 suman 4 puntos, 17–18 suman 4, 50–54 suman 6 y 56 aporta 2. Las comprobaciones nuevas de Mongo Express respaldan indicadores ya acreditados.

