# Evidencias de Unidad III

Registros obtenidos en las ejecuciones del 7–8 de diciembre de 2026. El equipo conservó los respaldos y las credenciales en el VPS con acceso restringido.

| Evidencia | Qué comprueba |
|---|---|
| [Conteos](validacion-u3/conteos.txt) y [manifiesto](../Backups/Base_Final_PostgreSQL.manifest.json) | 25 conteos históricos, 231 447 filas y 22 partidas recuperadas |
| [FK y secuencias](validacion-u3/integridad.txt), [restauración](validacion-u3/restauracion.txt) y [sumas del respaldo](validacion-u3/SHA256SUMS.txt) | 39 FK sin huérfanos, subtotales calculados y segunda carga desde el dump nativo. El archivo de sumas corresponde al directorio privado del VPS |
| [Rechazos PostgreSQL](validacion-u3/restricciones-activas.txt) | Aplicación real de FK, CHECK y UNIQUE |
| [Coherencia histórica](validacion-u3/coherencia-historica.json) | Importes y cantidades de seis pedidos y consistencia de cancelaciones y devoluciones |
| [Restauración MongoDB](validacion-u3/mongo-conteos.txt), [referencias históricas](validacion-u3/correspondencias-mongo.txt) y [rechazos activos](validacion-u3/mongo-restricciones-activas.txt) | 475 documentos, cinco vistas y comprobación de tipos, esquema e índices. Los identificadores de U2 quedan preservados |
| [Permisos](validacion-u3/privilegios-runtime.txt) y [JWT](validacion-u3/auth-vida-token.txt) | Contenedores con usuario de aplicación, credenciales acotadas y rechazo de tokens expirados o revocados |
| [96 solicitudes](validacion-u3/casos-academicos-ampliado.json) y [matriz de ejecución](../docs/matrices/Matriz_Casos_Prueba.md) | 50 casos HTTP con resultados por acción, estado, identidad académica y correlación. Incluye CRUD, integración, GraphQL, simulación y auditoría |
| [Pruebas locales](validacion-u3/pruebas-locales.json) | 144 resultados de contrato, comportamiento y artefactos, en una ejecución separada de la suite HTTP |
| [Falla MongoDB](validacion-u3/aislamiento-readiness.json), [reconciliación](validacion-u3/reconciliacion-lotes-previos.txt) y [falla SQL en GraphQL](validacion-u3/graphql-pg-aislado.txt) | Dependencias degradadas en contenedores de prueba aislados y recuperación de las escrituras coordinadas |
| [Vista GraphQL](validacion-u3/graphql-vista.txt) y [auditoría CRUD](validacion-u3/auditoria-cuatro-operaciones.txt) | Lectura autorizada de una vista real y correlación de eventos SQL y MongoDB |
| [HTTPS externo](validacion-u3/https-cliente-externo.json) y [captura Swagger](validacion-u3/swagger-https.png) | DNS, certificado, aplicación pública y contrato OpenAPI servidos desde Nginx |
| [Persistencia y disponibilidad](validacion-u3/vps-u3-verificado.txt), [administración](validacion-u3/vps-administracion.txt) y [respaldo operativo](validacion-u3/respaldo-u3-checksums.txt) | Reinicio U3 sin cambios en los arranques U2, acceso administrativo y sumas verificadas |
| [Diagramas](../docs/archify/README.md) | HTML, SVG, PNG del ERD y resultados de validación con navegador |
| [Informe PDF](../Reporte_Unidad3_Equipo.pdf) y [estado de implementación](../ESTADO_IMPLEMENTACION.md) | Entrega académica, estado de Git y limitaciones de la guía y del repositorio privado |

Las imágenes de `referencias/ejemplo-api/` se conservan como referencia visual del equipo.
