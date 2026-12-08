#!/usr/bin/env python3
"""
Convierte el respaldo MySQL Base_Final.sql al esquema PostgreSQL de la Unidad 3.

Salidas:
  Backups/Base_Final_PostgreSQL.data.sql    (datos; contiene datos personales,
                                             NO se versiona)
  Backups/Base_Final_PostgreSQL.sql         (esquema + datos; NO se versiona)
  Backups/Base_Final_PostgreSQL.schema.sql  (solo esquema; sí se versiona)

El script no modifica el respaldo original. Los conteos se comparan con los
INSERT realmente leídos y se imprimen al final.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "Backups" / "Base_Final.sql"
OUT_DATA = ROOT / "Backups" / "Base_Final_PostgreSQL.data.sql"
OUT_FULL = ROOT / "Backups" / "Base_Final_PostgreSQL.sql"
OUT_SCHEMA = ROOT / "Backups" / "Base_Final_PostgreSQL.schema.sql"
MIGRATIONS = ROOT / "sql" / "migrations"

# Orden de inserción respetando dependencias. Aun así el archivo desactiva
# triggers y FK con session_replication_role=replica durante la carga.
ORDER = [
    "tb_users", "tb_people", "tbc_categories", "tbc_payment_methods_types",
    "tb_payment_methods", "tb_products", "tbd_products_categories",
    "tbd_products_users_providers", "tbd_users_wishlist_products",
    "tb_user_addresses", "tbd_address_components", "tb_orders", "tb_carts",
    "tbd_cart_items", "tbd_order_items", "tb_shipments", "tb_order_cancellations",
    "tbd_cancellation_items", "tb_returns", "tbd_return_items", "tb_payments",
    "tb_refunds", "tb_payment_transaction", "tbd_user_payment_methods", "tb_logs",
]

SPECIAL_COLUMNS = {"password": "legacy_password_md5"}
SKIP_COLUMNS = {"subtotal"}  # columna generada en tbd_order_items
BOOL_TYPES = ("bit(1)", "tinyint(1)")
ZERO_DATE = re.compile(r"^0000-00-00(?: 00:00:00)?$")


def mysql_unescape(value: str) -> str:
    out = []
    i = 0
    escapes = {
        "0": "\x00", "'": "'", '"': '"', "b": "\b", "n": "\n",
        "r": "\r", "t": "\t", "Z": "\x1a", "\\": "\\",
    }
    while i < len(value):
        ch = value[i]
        if ch == "\\" and i + 1 < len(value):
            nxt = value[i + 1]
            out.append(escapes.get(nxt, nxt))
            i += 2
        else:
            out.append(ch)
            i += 1
    return "".join(out)


class SqlParser:
    def __init__(self, text: str):
        self.text = text
        self.n = len(text)

    def parse_inserts(self):
        """Genera (tabla, filas) para cada INSERT INTO ... VALUES."""
        pattern = re.compile(r"INSERT INTO `([^`]+)` VALUES ")
        pos = 0
        while True:
            match = pattern.search(self.text, pos)
            if not match:
                return
            table = match.group(1)
            i = match.end()
            rows = []
            while True:
                while i < self.n and self.text[i] in " \r\n\t":
                    i += 1
                if i >= self.n or self.text[i] == ";":
                    break
                if self.text[i] != "(":
                    raise ValueError(f"Se esperaba '(' en {table}, posición {i}")
                row, i = self.parse_tuple(i + 1)
                rows.append(row)
                while i < self.n and self.text[i] in " \r\n\t":
                    i += 1
                if i < self.n and self.text[i] == ",":
                    i += 1
                    continue
                break
            yield table, rows
            pos = i + 1

    def parse_tuple(self, i):
        values = []
        while True:
            while i < self.n and self.text[i] in " \r\n\t":
                i += 1
            value, i = self.parse_value(i)
            values.append(value)
            while i < self.n and self.text[i] in " \r\n\t":
                i += 1
            if i >= self.n:
                raise ValueError("Fin inesperado dentro de tupla")
            if self.text[i] == ",":
                i += 1
                continue
            if self.text[i] == ")":
                return values, i + 1
            raise ValueError(f"Separador inesperado {self.text[i]!r} en posición {i}")

    def parse_value(self, i):
        while i < self.n and self.text[i] in " \r\n\t":
            i += 1
        if self.text.startswith("NULL", i):
            return None, i + 4

        # Introducidores: _binary '...', _utf8mb4'...', b'...'
        for introducer in ("_binary", "_utf8mb4", "_utf8mb3", "_latin1"):
            if self.text.startswith(introducer, i):
                i += len(introducer)
                while i < self.n and self.text[i] in " \r\n\t":
                    i += 1
                break
        if i < self.n and self.text[i] == "b" and i + 1 < self.n and self.text[i + 1] == "'":
            i += 1

        if i < self.n and self.text[i] in "'\"":
            quote = self.text[i]
            i += 1
            chunks = []
            while i < self.n:
                ch = self.text[i]
                if ch == "\\" and i + 1 < self.n:
                    chunks.append(ch)
                    chunks.append(self.text[i + 1])
                    i += 2
                    continue
                if ch == quote:
                    if i + 1 < self.n and self.text[i + 1] == quote:
                        chunks.append(quote)
                        i += 2
                        continue
                    return mysql_unescape("".join(chunks)), i + 1
                chunks.append(ch)
                i += 1
            raise ValueError("Cadena sin cierre")

        start = i
        while i < self.n and self.text[i] not in ",)":
            i += 1
        raw = self.text[start:i].strip()
        if re.match(r"^-?\d+(?:\.\d+)?$", raw):
            return ("NUMBER", raw), i
        if raw.upper() == "NULL":
            return None, i
        return ("RAW", raw), i


def read_source_columns(text: str):
    tables = {}
    for match in re.finditer(r"CREATE TABLE `([^`]+)` \((.*?)\n\) ENGINE", text, re.S):
        table = match.group(1)
        cols = []
        for line in match.group(2).splitlines():
            cm = re.match(r"\s*`([^`]+)`\s+([a-zA-Z]+(?:\([^)]*\))?)", line)
            if cm:
                name, ctype = cm.group(1), cm.group(2).lower()
                if name.upper() in ("PRIMARY", "UNIQUE", "CONSTRAINT"):
                    continue
                cols.append((name, ctype))
        tables[table] = cols
    return tables


def pg_identifier(name: str) -> str:
    n = name.lower()
    return SPECIAL_COLUMNS.get(n, n)


def is_bool(ctype: str) -> bool:
    return any(t in ctype for t in BOOL_TYPES)



TARGET_BOOLEAN_COLUMNS = {
    "tb_users": {"status"},
    "tb_people": {"status"},
    "tbc_categories": {"status"},
    "tb_products": {"status"},
    "tbc_payment_methods_types": {"status"},
    "tb_payment_methods": {"status"},
    "tb_user_addresses": {"is_default", "status"},
    "tb_orders": {"status"},
    "tb_carts": {"status"},
    "tbd_products_categories": {"status"},
    "tbd_products_users_providers": {"status"},
    "tbd_users_wishlist_products": {"status"},
    "tbd_address_components": {"status"},
    "tbd_user_payment_methods": {"is_default", "status"},
    "tb_logs": {"operation_status"},
}


def sql_literal(value, bool_col: bool):
    if value is None:
        return "NULL"

    if bool_col:
        raw = value[1] if isinstance(value, tuple) else value
        text = str(raw).strip().lower()

        true_values = {
            "1", "true", "t", "b'1'",
            "\\1", "\x01", "0x01"
        }

        false_values = {
            "0", "false", "f", "b'0'",
            "\\0", "\x00", "0x00"
        }

        if text in true_values:
            return "true"

        if text in false_values:
            return "false"

        raise ValueError("Unsupported boolean value in source data")

    if isinstance(value, tuple):
        kind, raw = value
        if kind == "NUMBER":
            return raw
        value = raw

    text = str(value)

    if ZERO_DATE.match(text):
        return "NULL"

    text = text.replace("\x00", "")

    return "'" + text.replace("'", "''") + "'"


def convert_rows(table, source_cols, rows):
    mapped = []
    source_names = []
    for name, ctype in source_cols:
        if table == "tbd_order_items" and name in SKIP_COLUMNS:
            continue
        source_names.append((name, pg_identifier(name), pg_identifier(name) in TARGET_BOOLEAN_COLUMNS.get(table, set())))
    existing = {p for _, p, _ in source_names}
    creation_idx = next((i for i, (_, p, _) in enumerate(source_names) if p == "creation_date"), None)

    for values in rows:
        if len(values) != len(source_cols):
            raise ValueError(f"{table}: se esperaban {len(source_cols)} columnas, llegaron {len(values)}")
        row = {}
        selected_values = [v for (name, _), v in zip(source_cols, values) if not (table == "tbd_order_items" and name in SKIP_COLUMNS)]
        for (_, pgname, bool_col), value in zip(source_names, selected_values):
            row[pgname] = sql_literal(value, bool_col)
        # Columnas NOT NULL con DEFAULT/ON UPDATE en MySQL que pueden venir NULL.
        for col in ("last_update", "avalaible_date"):
            if col in row and row[col] == "NULL":
                row[col] = row.get("creation_date", "CURRENT_TIMESTAMP")
        if "creation_date" in row and row["creation_date"] == "NULL":
            row["creation_date"] = "CURRENT_TIMESTAMP"
        mapped.append(row)
    columns = [p for _, p, _ in source_names]
    return columns, mapped


def write_data(tables_rows, tables_cols):
    out = []
    out.append("-- Datos convertidos desde Base_Final.sql (MySQL 8.0.44) a PostgreSQL 16.")
    out.append("-- ADVERTENCIA: contiene datos personales y hashes heredados. No versionar.")
    out.append("SET client_encoding = 'UTF8';")
    out.append("SET standard_conforming_strings = on;")
    out.append("-- Desactiva triggers/FK durante la carga; requiere un rol con permiso.")
    out.append("SET session_replication_role = replica;")
    out.append("")
    counts = {}
    for table in ORDER:
        if table not in tables_rows:
            counts[table] = 0
            continue
        columns, rows = convert_rows(table, tables_rows[table][0], tables_rows[table][1])
        counts[table] = len(rows)
        out.append(f"-- {table}: {len(rows)} filas")
        for start in range(0, len(rows), 400):
            chunk = rows[start:start + 400]
            values = ",\n".join(
                "(" + ", ".join(r.get(c, "NULL") for c in columns) + ")" for r in chunk
            )
            out.append(f"INSERT INTO {table} ({', '.join(columns)}) VALUES\n{values};")
        out.append("")
    out.append("SET session_replication_role = origin;")
    out.append("")
    for table in ORDER:
        cols = tables_rows.get(table, [None, []])[0]
        id_col = next((pg_identifier(n) for n, _ in (cols or []) if pg_identifier(n) in ("id", "person_id")), None)
        if id_col:
            out.append(
                f"SELECT setval(pg_get_serial_sequence('{table}', '{id_col}'), "
                f"COALESCE(max({id_col}), 1), max({id_col}) IS NOT NULL) FROM {table};"
            )
    out.append("ANALYZE;")
    out.append("")
    return "\n".join(out), counts


def schema_sql():
    parts = []
    for file in sorted(MIGRATIONS.glob("*.sql")):
        if file.name.startswith(("008", "009")):
            continue
        parts.append(f"-- ===== {file.name} =====")
        parts.append(file.read_text(encoding="utf-8"))
    return "\n\n".join(parts)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--source", type=Path, default=SOURCE)
    parser.add_argument("--keep-full", action="store_true", help="genera también el archivo con datos")
    args = parser.parse_args()

    text = args.source.read_text(encoding="utf-8", errors="replace")
    source_hash = hashlib.sha256(text.encode("utf-8")).hexdigest()
    print(f"Origen: {args.source} ({len(text)} bytes, sha256={source_hash})")

    tables_rows = read_source_columns(text)
    parsed = {}
    for table, rows in SqlParser(text).parse_inserts():
        parsed.setdefault(table, []).append(rows)
    # Aplana lotes del mismo INSERT.
    flat = {t: [row for batch in batches for row in batch] for t, batches in parsed.items()}
    print(f"Tablas con INSERT: {len(flat)}; filas totales: {sum(len(v) for v in flat.values())}")

    missing = [t for t in ORDER if t not in flat]
    if missing:
        print("Tablas sin INSERT en el respaldo: " + ", ".join(missing))

    data_sql, counts = write_data({t: (tables_rows[t], flat[t]) for t in flat if t in tables_rows}, tables_rows)

    schema = schema_sql()
    schema = (
        "-- ============================================================================\n"
        "-- Base_Final_PostgreSQL.schema.sql\n"
        "-- Esquema reproducible de la Unidad 3. No contiene datos.\n"
        f"-- Origen: Base_Final.sql sha256={source_hash}\n"
        "-- ============================================================================\n\n"
        + schema
    )
    OUT_SCHEMA.write_text(schema, encoding="utf-8")
    OUT_DATA.write_text(data_sql, encoding="utf-8")
    if args.keep_full:
        OUT_FULL.write_text(schema + "\n\n" + data_sql, encoding="utf-8")

    manifest = {
        "source": str(args.source.name),
        "source_sha256": source_hash,
        "source_bytes": len(text),
        "converted_at": "generado por convert_mysql_dump.py",
        "tables": counts,
        "total_rows": sum(counts.values()),
    }
    (ROOT / "Backups" / "Base_Final_PostgreSQL.manifest.json").write_text(
        json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8"
    )
    print("\nConteos convertidos:")
    for table in ORDER:
        print(f"  {table:32s} {counts.get(table, 0):>8d}")
    print(f"  {'TOTAL':32s} {sum(counts.values()):>8d}")
    print(f"\nEsquema: {OUT_SCHEMA} ({OUT_SCHEMA.stat().st_size} bytes)")
    print(f"Datos:   {OUT_DATA} ({OUT_DATA.stat().st_size} bytes)")


if __name__ == "__main__":
    sys.exit(main())
