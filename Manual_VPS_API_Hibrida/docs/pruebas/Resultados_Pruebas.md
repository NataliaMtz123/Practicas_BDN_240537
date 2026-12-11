# Resultados de pruebas


**Integrantes del equipo (7A-IDGDS):** Yazmin Ariana Esquivel Márquez (240235), Cristopher Joseph Escamilla Vargas (240687), Jorge Olaf García Quiroga (240508), Uriel Leonardo González Hernández (240463), Ingrid Natalia Martínez Carrasco (240537), Yhostin Manuel Ramírez González (240071).

## Ejecución local automatizada (real)
- Fecha: 2026-12-07 (ejecución reportada por usuario).
- Comando: `npm test`
- Resultado: **144 aprobadas, 0 fallidas, 144 totales**.
- Duración: **3561 ms**.
- Evidencia: `tests/.artifacts/unit-results.json`.

## Cobertura técnica validada localmente
- Autenticación JWT, RBAC, ownership.
- Validación Zod y contratos de rutas.
- Contrato OpenAPI (71 rutas / 52 schemas).
- Artefactos SQL/Mongo (estructura/consistencia).
- Reglas de simulación y servicios.
- GraphQL schema/guards básicos.

## No verificado aún (requiere motores/VPS)
- Restauración real de `Base_Final.sql` en PostgreSQL 16 en entorno limpio.
- Ejecución de `009_validation.sql` contra BD real.
- CRUD runtime completo contra PostgreSQL/MongoDB.
- Integración híbrida real con falla de MongoDB y reconciliación.
- GraphQL protegido contra PostgreSQL/Mongo reales.
- Swagger/health/GraphQL por HTTPS en VPS.
- Persistencia tras reinicio de contenedores.

## Criterio de honestidad
Los casos PDF (53) se consideran verificados solo cuando exista ejecución y evidencia por caso. El conteo 144/144 corresponde a pruebas automatizadas locales del repositorio.
