# Índice de documentación técnica ? API Híbrida E-Commerce (U3)


**Integrantes del equipo (7A-IDGDS):** Yazmin Ariana Esquivel Márquez (240235), Cristopher Joseph Escamilla Vargas (240687), Jorge Olaf García Quiroga (240508), Uriel Leonardo González Hernández (240463), Ingrid Natalia Martínez Carrasco (240537), Yhostin Manuel Ramírez González (240071).

Este directorio concentra la documentación técnica de la Unidad 3. El resumen ejecutivo está en [`../README.md`](../README.md).

## Documentos principales

| Documento | Contenido |
|---|---|
| [`../README.md`](../README.md) | Guía general, instalación, ejecución, endpoints y estado |
| [`../ESTADO_IMPLEMENTACION.md`](../ESTADO_IMPLEMENTACION.md) | Avance vivo, bloqueos y pr?ximas acciones |
| [`../Reporte_Unidad3_Equipo.pdf`](../Reporte_Unidad3_Equipo.pdf) | Reporte técnico académico (7 capítulos) |
| [`openapi.json`](openapi.json) | Contrato OpenAPI 3.0.3 exportado (71 rutas, 52 schemas) |
| [Gu?a oficial UTXJ (17 p?ginas)](referencias/Guia_Practica_Unidad_3_API_Hibrida_ECommerce_UTXJ.pdf) | Fuente primaria de fases A?J y criterios t?cnicos; sin ponderaci?n |
| [?ndice de la gu?a](referencias/README.md) | P?gina y secci?n de cada fase; SHA-256 del PDF |

## Modelado y datos

| Documento | Contenido |
|---|---|
| [modelo-relacional/Adaptacion_Base_Final.md](modelo-relacional/Adaptacion_Base_Final.md) | Adaptación MySQL 8 ? PostgreSQL 16, integridad, conteos y tablas técnicas |
| [modelo-relacional/Equivalencia_Objetos_SQL.md](modelo-relacional/Equivalencia_Objetos_SQL.md) | Equivalencia de triggers, vistas, procedimientos y funciones |
| [diccionarios/Diccionario_SQL.md](diccionarios/Diccionario_SQL.md) | Diccionario de datos SQL (tablas/campos/constraints/relación endpoint) |
| [schemas/Schemas_NoSQL.md](schemas/Schemas_NoSQL.md) | Modelos/validators de colecciones MongoDB |
| [diccionarios/Diccionario_NoSQL.md](diccionarios/Diccionario_NoSQL.md) | Diccionario de campos BSON por colección |

## Arquitectura y diagramas

| Recurso | Contenido |
|---|---|
| [archify/arquitectura-u3.json](archify/arquitectura-u3.json) | Candidato Archify de arquitectura (fuente) |
| [archify/arquitectura-u3.delivery-pending.json](archify/arquitectura-u3.delivery-pending.json) | Estado de entrega Archify pendiente |
| [archify/README.md](archify/README.md) | Instrucciones de finalización/exportación Archify |
| [diagramas/](diagramas/) | Diagramas SVG/PNG de apoyo |
| [arquitectura/Arquitectura_Tecnologica.md](arquitectura/Arquitectura_Tecnologica.md) | Descripción técnica de componentes y flujos |

## Matrices

| Matriz | Cobertura |
|---|---|
| [matrices/Matriz_Cumplimiento_Unidad3.md](matrices/Matriz_Cumplimiento_Unidad3.md) | Fases A–J y criterios de aceptación p.17 |
| [matrices/Matriz_Cobertura_SQL.md](matrices/Matriz_Cobertura_SQL.md) | 25 tablas SQL originales + 3 técnicas |
| [matrices/Matriz_Cobertura_NoSQL.md](matrices/Matriz_Cobertura_NoSQL.md) | 4 colecciones + 5 vistas MongoDB |
| [matrices/Matriz_Roles_Permisos.md](matrices/Matriz_Roles_Permisos.md) | 7 roles, privilegios y endpoints |
| [matrices/Matriz_Referencias_SQL_NoSQL.md](matrices/Matriz_Referencias_SQL_NoSQL.md) | Referencias cruzadas e integridad híbrida |
| [matrices/Matriz_Casos_Prueba.md](matrices/Matriz_Casos_Prueba.md) | 53 casos PDF + pruebas adicionales |
| [matrices/Matriz_Evidencias.md](matrices/Matriz_Evidencias.md) | Evidencias requeridas y estado |

## Operación y pruebas

| Documento | Contenido |
|---|---|
| [operacion/Operacion_VPS.md](operacion/Operacion_VPS.md) | Despliegue, respaldo, verificación y recuperación |
| [pruebas/Resultados_Pruebas.md](pruebas/Resultados_Pruebas.md) | Resultados locales reales y pruebas pendientes |
| [simulacion/Justificacion_Simulacion.md](simulacion/Justificacion_Simulacion.md) | Parámetros, coherencia y controles de simulación |
| [../evidencias/INDICE_EVIDENCIAS.md](../evidencias/INDICE_EVIDENCIAS.md) | Índice de evidencias |
| [../evidencias/GUIA_CAPTURAS_PENDIENTES.md](../evidencias/GUIA_CAPTURAS_PENDIENTES.md) | Guía exacta de capturas pendientes |

## Nota de integridad

Los documentos diferencian expl?citamente: **implementado localmente**, **verificado localmente**, **verificado con motores reales** y **verificado remotamente (VPS)**. No se incluyen secretos, `.env` reales, tokens ni respaldos con datos sensibles.
