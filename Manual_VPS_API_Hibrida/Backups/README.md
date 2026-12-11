# Respaldos y Artefactos de Restauración (`API/Backups/`)

> **Política de seguridad:** los respaldos con datos personales y hashes históricos (`Base_Final.sql`, `Base_Final_PostgreSQL.sql`, `Base_Final_PostgreSQL.data.sql`) se conservan **únicamente en local** y quedan excluidos de futuros commits mediante [`API/.gitignore`](../.gitignore). En el repositorio se publican únicamente el esquema sin datos (`Base_Final_PostgreSQL.schema.sql`), el manifiesto estadístico (`Base_Final_PostgreSQL.manifest.json`) y los scripts reproducibles en [`sql/migrations/`](../sql/migrations/).

---

## 1. Inventario de archivos

| Archivo | Propósito | Tamaño / Estado | Publicable en Git |
|---|---|---|---|
| `Base_Final.sql` | Respaldo oficial original MySQL 8.0.44 (`db_test`) sin modificar | `40,373,106` bytes (local) | **No** (contiene datos personales y MD5 heredados; excluido en `.gitignore`) |
| `Base_Final_PostgreSQL.schema.sql` | DDL completo para PostgreSQL 16 (19 ENUMs, 28 tablas, 12 funciones, 49 triggers, 31 vistas, 4 procedimientos) | `41 KB` aprox. | **Sí** (sin datos personales ni contraseñas) |
| `Base_Final_PostgreSQL.data.sql` | Datos convertidos (`231,447` registros originales) con `session_replication_role = replica` controlado y ajuste de secuencias mediante `setval` | `> 40 MB` (local) | **No** (excluido por `*.data.sql`) |
| `Base_Final_PostgreSQL.sql` | Respaldo unificado (`schema.sql` + `data.sql`) | Local | **No** (excluido en `.gitignore`) |
| `Base_Final_PostgreSQL.manifest.json` | Conteos por tabla, hash normalizado y totales verificados | `~1 KB` | **Sí** |

---

## 2. Verificación de integridad de `Base_Final.sql`

Se comprobó la integridad criptográfica SHA-256 diferenciando explícitamente los bytes originales en disco (CRLF de Windows) del texto normalizado a LF usado por el convertidor [`scripts/migracion/convert_mysql_dump.py`](../scripts/migracion/convert_mysql_dump.py):

| Representación | Bytes | SHA-256 |
|---|---:|---|
| **Bytes originales en disco (`Base_Final.sql`)** | `40,373,106` | `6698d3c19346d3e117e17aae81978afbdf2da2c1d1da786ff5a1dd9132ceb73d` |
| **Texto normalizado (`\r\n` → `\n`, UTF-8)** | `39,989,536` | `4c868b81a057639c81f34170dbd13b7a51debda51603014edb78ada2801bbdf7` |

> **Nota:** el hash normalizado corresponde exclusivamente a la reproducibilidad del convertidor multiplataforma y **no sustituye** el hash de los bytes originales del respaldo entregado por el docente.

---

## 3. Conteo de registros originales vs. extensiones U3

El respaldo `Base_Final.sql` aporta **25 tablas de negocio** y **231,447 registros originales** (22 partidas hist?ricas recuperadas del INSERT con columnas expl?citas). Las **3 tablas técnicas** de Unidad 3 (`tb_u3_schema_migrations`, `tb_u3_hybrid_operations`, `tb_u3_simulation_jobs`) inician en `0` filas y **no sustituyen** a las 25 tablas originales.

Los detalles tabla por tabla y el procedimiento reproducible de restauración en PostgreSQL 16 se encuentran en [Adaptacion_Base_Final.md](../docs/modelo-relacional/Adaptacion_Base_Final.md) y [`scripts/migracion/`](../scripts/migracion/).

---

## 4. Estado de restauración

- **Conversión a DDL/DML PostgreSQL:** ejecutada y verificada estáticamente (`tests/05_sql_artifacts.test.js`).
- **Restauración real contra PostgreSQL 16:** **Pendiente por dependencia** (en el entorno local Windows no están instalados Docker ni `psql`; el procedimiento reproducible queda listo en [`scripts/despliegue/`](../scripts/despliegue/) y [`docker-compose.u3.yml`](../docker-compose.u3.yml)).
