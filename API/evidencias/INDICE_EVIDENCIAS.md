# Índice de evidencias ? Unidad 3


**Integrantes del equipo (7A-IDGDS):** Yazmin Ariana Esquivel Márquez (240235), Cristopher Joseph Escamilla Vargas (240687), Jorge Olaf García Quiroga (240508), Uriel Leonardo González Hernández (240463), Ingrid Natalia Martínez Carrasco (240537), Yhostin Manuel Ramírez González (240071).

Las evidencias reales deben almacenarse en la carpeta correspondiente. Las 36 imagenes de `referencias/ejemplo-api/` son **solo referencia visual**, no evidencia del proyecto.

## Carpetas

| Carpeta | Contenido esperado | Estado |
|---|---|---|
| `01_arquitectura_vps/` | Inventario VPS, docker ps/network/volume, diagrama arquitectura | Pendiente |
| `02_modelado_archify/` | Exportaciones Archify, modelo relacional, diccionarios/schemas | Parcial local |
| `03_autenticacion_roles/` | Login, JWT, 401/403, RBAC por rol | Pendiente runtime |
| `04_crud_sql/` | CRUD PostgreSQL (usuarios, productos, pedidos, etc.) | Pendiente runtime |
| `05_crud_nosql/` | CRUD MongoDB (addresses, reviews, tracking, logs) | Pendiente runtime |
| `06_integracion_hibrida/` | Perfil/detalle híbrido, 202, reconciliación | Pendiente runtime |
| `07_graphql/` | Queries/mutations GraphQL autorizadas/denegadas | Pendiente runtime |
| `08_simulacion_masiva/` | Jobs, conteos, parámetros, duración | Pendiente runtime |
| `09_auditoria/` | tb_logs/col_logs, request_id, denied/login fail | Pendiente runtime |
| `10_swagger/` | Swagger UI, OpenAPI, Authorize, respuestas | Parcial local |
| `11_despliegue/` | compose up, health, restart sin borrar vol?menes | Pendiente VPS |
| `12_pruebas/` | Resultados de pruebas, capturas de ejecución | Local disponible |
| `13_control_versiones/` | git status/log/branch/remotes/commits | Parcial local |

## Evidencia local ya disponible
- `tests/.artifacts/unit-results.json` (144/144 aprobadas, 0 fallidas, 3561 ms, 2026-12-07).
- `docs/openapi.json` (contrato exportado).
- `Backups/Base_Final_PostgreSQL.manifest.json` y artefactos SQL.

## Convención de nombres
`EV-<FASE>-<CASO>-<descripcion-corta>.<ext>` ejemplo: `EV-C-AU01-login-superadmin.png`.
