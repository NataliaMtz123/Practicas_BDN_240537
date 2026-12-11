# Índice de documentación técnica — API Híbrida E-Commerce (U3)


**Integrantes del equipo (7A-IDGDS):** Yazmin Ariana Esquivel Márquez (240235), Cristopher Joseph Escamilla Vargas (240687), Jorge Olaf García Quiroga (240508), Uriel Leonardo González Hernández (240463), Ingrid Natalia Martínez Carrasco (240537), Yhostin Manuel Ramírez González (240071).

Este directorio concentra la documentación técnica de la Unidad 3. El resumen ejecutivo está en [`../README.md`](../README.md).

## Documentos principales

| Documento | Contenido |
|---|---|
| [`../README.md`](../README.md) | Guía general, instalación, ejecución, endpoints y estado |
| [`ESTADO_IMPLEMENTACION.md`](ESTADO_IMPLEMENTACION.md) | Avance vivo, bloqueos y próximas acciones |
| [`../Reporte_Unidad3_Equipo.docx`](../Reporte_Unidad3_Equipo.docx) | Reporte del equipo en formato Word editable, regenerado desde el HTML vigente |
| [`../Reporte_Unidad3_Equipo.pdf`](../Reporte_Unidad3_Equipo.pdf) | Último PDF revisado anteriormente (12 páginas); todavía no está sincronizado con la fuente HTML/DOCX actualizada el 10 de diciembre. |
| [`diccionarios/index.html`](diccionarios/index.html) | Índice web de tablas SQL y colecciones MongoDB |
| [`openapi.yaml`](openapi.yaml) | OpenAPI YAML equivalente al contrato JSON |
| [`openapi.json`](openapi.json) | Contrato OpenAPI 3.0.3 exportado (82 rutas, 124 operaciones y 61 schemas) |
| [Guía oficial UTXJ (17 páginas)](referencias/Guia_Practica_Unidad_3_API_Hibrida_ECommerce_UTXJ.pdf) | Fuente primaria de fases A–J y criterios técnicos; sin ponderación |
| [Índice de la guía](referencias/README.md) | Página y sección de cada fase; SHA-256 del PDF |

## Modelado y datos

| Documento | Contenido |
|---|---|
| [modelo-relacional/Adaptacion_Base_Final.md](modelo-relacional/Adaptacion_Base_Final.md) | Adaptación MySQL 8 a PostgreSQL 16, integridad, conteos y tablas técnicas |
| [modelo-relacional/Equivalencia_Objetos_SQL.md](modelo-relacional/Equivalencia_Objetos_SQL.md) | Equivalencia de triggers, vistas, procedimientos y funciones |
| [diccionarios/Diccionario_SQL.md](diccionarios/Diccionario_SQL.md) | Diccionario de datos SQL (tablas/campos/constraints/relación endpoint) |
| [schemas/Schemas_NoSQL.md](schemas/Schemas_NoSQL.md) | Modelos/validators de colecciones MongoDB |
| [diccionarios/Diccionario_NoSQL.md](diccionarios/Diccionario_NoSQL.md) | Diccionario de campos BSON por colección |

## Arquitectura y diagramas

| Recurso | Contenido |
|---|---|
| [archify/arquitectura-u3.json](archify/arquitectura-u3.json) | Candidato Archify de arquitectura (fuente) |
| [archify/README.md](archify/README.md) | Nueve ERD temáticos Archify completos en HTML/SVG y fuentes |
| [archify/](archify/) | Modelos y diagramas Archify exportados |
| [arquitectura/Arquitectura_Tecnologica.md](arquitectura/Arquitectura_Tecnologica.md) | Descripción técnica de componentes y flujos |
| [diccionarios/index.html](diccionarios/index.html) | Índice web para localizar tablas, colecciones y definiciones |
| [openapi.json](openapi.json) y [openapi.yaml](openapi.yaml) | Contratos generados desde el mismo módulo fuente |
| [ESTADO_IMPLEMENTACION.md](ESTADO_IMPLEMENTACION.md) | Registro cronológico y verificaciones del proyecto |

## Evidencia y cierre

| Recurso | Contenido |
|---|---|
| [Replay SQL en VPS](evidencias/validacion-u3/replay-auditoria-vps-20261209.json) | Reproceso real de eventos JSONL y correlacion de request IDs. |
| [Node 162/162](evidencias/validacion-u3/pruebas-node-comerciales-20261210.json) | Ejecutor real: 162 pruebas individuales en 11 suites. |
| [Referencias U3](evidencias/validacion-u3/referencias-u3-operativas-20261209.json) | 50/50 referencias U3 tipadas contra SQL; fuentes REST, GraphQL y simulacion por separado. |
| [Replay SQL/Mongo aislado](evidencias/validacion-u3/replay-auditoria-mongo-aislado-20261209.json) y [script](../scripts/verificacion/test_mongo_audit_replay_aislado.sh) | Caida, persistencia tras reinicio, reproceso correlacionado, redaccion e idempotencia en red Docker aislada. |
| [Seguridad de dependencias](evidencias/validacion-u3/dependencias-vps-20261209.json) | npm audit y versiones fijadas tras corregir avisos. |
| [Referencias historicas](evidencias/validacion-u3/referencias-historicas-u2-20261209.json) | 30 referencias historicas verificadas por documento. |

## Matrices

| Matriz | Cobertura |
|---|---|
| [matrices/Matriz_Cumplimiento_U3.md](matrices/Matriz_Cumplimiento_U3.md) | Fases A–J y criterios de aceptación p.17 |
| [matrices/Matriz_Relaciones_SQL.md](matrices/Matriz_Relaciones_SQL.md) | 39 claves foráneas SQL con cardinalidad y nulabilidad |
| [matrices/Matriz_Cobertura_SQL.md](matrices/Matriz_Cobertura_SQL.md) | 25 tablas SQL originales + 3 técnicas |
| [matrices/Matriz_Cobertura_NoSQL.md](matrices/Matriz_Cobertura_NoSQL.md) | 4 colecciones + 5 vistas MongoDB |
| [matrices/Matriz_Roles_Permisos.md](matrices/Matriz_Roles_Permisos.md) | 7 roles, privilegios y endpoints |
| [matrices/Matriz_Referencias_SQL_NoSQL.md](matrices/Matriz_Referencias_SQL_NoSQL.md) | Referencias cruzadas e integridad híbrida |
| [validacion-u3/referencias-historicas-u2-20261209.json](evidencias/validacion-u3/referencias-historicas-u2-20261209.json) | Comparacion por documento de 30 referencias U2, con hashes de _id |
| [matrices/Matriz_Casos_Prueba.md](matrices/Matriz_Casos_Prueba.md) | 53 casos PDF + pruebas adicionales |
| [matrices/Matriz_Evidencias.md](matrices/Matriz_Evidencias.md) | Evidencias requeridas y estado |

## Reporte académico

- [Word editable](../Reporte_Unidad3_Equipo.docx)
- [PDF](../Reporte_Unidad3_Equipo.pdf)
- [Fuente HTML](reporte/Reporte_Unidad3_Equipo.html)

## Operación y pruebas

| Documento | Contenido |
|---|---|
| [operacion/Operacion_VPS.md](operacion/Operacion_VPS.md) | Despliegue, respaldo, verificación y recuperación |
| [pruebas/Resultados_Pruebas.md](pruebas/Resultados_Pruebas.md) | Resultados locales reales y pruebas pendientes |
| [simulacion/Justificacion_Simulacion.md](simulacion/Justificacion_Simulacion.md) | Parámetros, coherencia y controles de simulación |
| [evidencias/INDICE_EVIDENCIAS.md](evidencias/INDICE_EVIDENCIAS.md) | Índice de evidencias |
| [evidencias/GUIA_CAPTURAS_PENDIENTES.md](evidencias/GUIA_CAPTURAS_PENDIENTES.md) | Guía exacta de capturas pendientes |

## Nota de integridad

Los documentos diferencian explícitamente: **implementado localmente**, **verificado localmente**, **verificado con motores reales** y **verificado remotamente (VPS)**. No se incluyen secretos, `.env` reales, tokens ni respaldos con datos sensibles.

### Cierre del 9 de diciembre de 2026

- [Simulacion de volumen pequeno](evidencias/validacion-u3/simulacion-volumen-prueba-20261209.json): evidencia real, no equivale a la carga masiva.
- [Replay MongoDB aislado](evidencias/validacion-u3/replay-auditoria-mongo-aislado-20261209.json): contingencia, reinicio, replay e idempotencia.
- [Referencias U3](evidencias/validacion-u3/referencias-u3-operativas-20261209.json): 50 referencias tipadas revisadas.
- [Guia de demostracion](GUIA_DEMOSTRACION_DOCENTE.md): flujos y capturas en vivo pendientes.
- [Reporte PDF](../Reporte_Unidad3_Equipo.pdf): exportación de 14 páginas desde el HTML vigente, revisada visualmente página por página el 11 de diciembre de 2026. Su SHA-256 coincide con la exportación candidata revisada.
