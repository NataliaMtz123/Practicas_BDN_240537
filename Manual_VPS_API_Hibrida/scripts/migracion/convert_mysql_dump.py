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
GENERATED_COLUMNS = {"tbd_order_items": {"subtotal"}}
ZERO_DATE = re.compile(r"^0000-00-00(?: 00:00:00)?$")
SQL_COMMENT = r"/\*[\s\S]*?\*/|\#[^\n]*|--(?=\s|$)[^\n]*"
TRIVIA = re.compile(rf"(?:\s+|{SQL_COMMENT})*")
IDENTIFIER = re.compile(r"`(?:[^`]|\x60\x60)+`|[a-zA-Z_][a-zA-Z_0-9$]*")
DELIMITER = re.compile(r"DELIMITER[ \t]+(\S+)[ \t]*(?:\r?\n|$)", re.I)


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

    def statements(self):
        """Localiza sentencias completas, incluidos los bloques DELIMITER de mysqldump."""
        delimiter = ";"
        quoted = r"""'(?:[^'\\]|\\[\s\S]|'')*'|"(?:[^"\\]|\\[\s\S]|"")*"|`(?:[^`]|\x60\x60)*`"""
        pos = 0
        while pos < self.n:
            start = self.skip_trivia(pos)
            if start == self.n:
                return
            directive = DELIMITER.match(self.text, start)
            if directive:
                delimiter = directive[1]
                pos = directive.end()
                continue
            tokens = re.compile(rf"(?P<end>{re.escape(delimiter)})|{SQL_COMMENT}|{quoted}|(?P<broken>['\"`]|/\*)")
            for token in tokens.finditer(self.text, start):
                if token.lastgroup == "broken":
                    raise ValueError(f"Literal o comentario sin cierre en posición {token.start()}")
                if token.lastgroup == "end":
                    yield start, token.start()
                    pos = token.end()
                    break
            else:
                raise ValueError(f"Sentencia sin delimitador en posición {start}")

    def skip_trivia(self, i):
        return TRIVIA.match(self.text, i).end()

    def identifier(self, i):
        match = IDENTIFIER.match(self.text, self.skip_trivia(i))
        if not match:
            raise ValueError(f"Identificador inválido en posición {i}")
        name = match[0]
        return (name[1:-1].replace("``", "`") if name.startswith("`") else name), match.end()

    def parse_inserts(self):
        """Genera (tabla, columnas explícitas o None, filas) por lote."""
        insert = re.compile(r"(?:INSERT|REPLACE)\b", re.I)
        into = re.compile(r"INTO\b", re.I)
        values = re.compile(r"VALUES\b", re.I)
        for start, end in self.statements():
            match = insert.match(self.text, start)
            if not match:
                continue
            keyword = into.match(self.text, self.skip_trivia(match.end()))
            if match[0].upper() != "INSERT" or not keyword:
                raise ValueError(f"Inserción no compatible en posición {start}")
            table, i = self.identifier(keyword.end())
            i = self.skip_trivia(i)
            columns = None
            if self.text[i] == "(":
                columns = []
                while True:
                    column, i = self.identifier(i + 1)
                    columns.append(column)
                    i = self.skip_trivia(i)
                    if self.text[i] == ")":
                        i += 1
                        break
                    if self.text[i] != ",":
                        raise ValueError(f"Lista de columnas inválida en posición {i}")
            keyword = values.match(self.text, self.skip_trivia(i))
            if not keyword:
                raise ValueError(f"Se esperaba VALUES en posición {i}")
            i = keyword.end()
            rows = []
            while True:
                i = self.skip_trivia(i)
                if i >= end or self.text[i] != "(":
                    raise ValueError(f"Se esperaba '(' en {table}, posición {i}")
                row, i = self.parse_tuple(i + 1)
                rows.append(row)
                i = self.skip_trivia(i)
                if i == end:
                    break
                if i > end or self.text[i] != ",":
                    raise ValueError(f"Final de lote inválido en {table}, posición {i}")
                i += 1
            yield table, columns, rows

    def parse_tuple(self, i):
        values = []
        while True:
            i = self.skip_trivia(i)
            value, i = self.parse_value(i)
            values.append(value)
            i = self.skip_trivia(i)
            if i >= self.n:
                raise ValueError("Fin inesperado dentro de tupla")
            if self.text[i] == ",":
                i += 1
                continue
            if self.text[i] == ")":
                return values, i + 1
            raise ValueError(f"Separador inesperado en posición {i}")

    def parse_value(self, i):
        while i < self.n and self.text[i] in " \r\n\t":
            i += 1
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

        match = re.match(r"[^\s,);/#]+", self.text[i:i + 256])
        if not match:
            raise ValueError(f"Valor inválido en posición {i}")
        raw = match[0]
        i += len(raw)
        if re.fullmatch(r"[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[Ee][+-]?\d+)?", raw):
            return ("NUMBER", raw), i
        if raw.upper() == "NULL":
            return None, i
        if re.fullmatch(r"0x[01]{2}|DEFAULT", raw, re.I):
            return ("RAW", raw), i
        raise ValueError(f"Valor no compatible en posición {i - len(raw)}")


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
    generated = GENERATED_COLUMNS.get(table, set())
    for index, (name, _) in enumerate(source_cols):
        pgname = pg_identifier(name)
        if pgname in generated:
            continue
        source_names.append((index, pgname, pgname in TARGET_BOOLEAN_COLUMNS.get(table, set())))

    for values in rows:
        if len(values) != len(source_cols):
            raise ValueError(f"{table}: se esperaban {len(source_cols)} columnas, llegaron {len(values)}")
        row = {}
        for index, pgname, bool_col in source_names:
            try:
                row[pgname] = sql_literal(values[index], bool_col)
            except ValueError as error:
                raise ValueError(f"{table}.{pgname}: {error}") from None
        # Columnas NOT NULL con DEFAULT/ON UPDATE en MySQL que pueden venir NULL.
        for col in ("last_update", "avalaible_date"):
            if col in row and row[col] == "NULL":
                row[col] = row.get("creation_date", "CURRENT_TIMESTAMP")
        if "creation_date" in row and row["creation_date"] == "NULL":
            row["creation_date"] = "CURRENT_TIMESTAMP"
        mapped.append(row)
    columns = [p for _, p, _ in source_names]
    return columns, mapped


def read_batches(text, tables_cols):
    batches = {}
    for name, columns, rows in SqlParser(text).parse_inserts():
        table = name.lower()
        if table not in ORDER or table not in tables_cols:
            raise ValueError(f"Tabla INSERT no reconocida: {table}")
        source_cols = tables_cols[table]
        if columns is not None:
            by_name = {name.lower(): (name, ctype) for name, ctype in source_cols}
            names = [name.lower() for name in columns]
            if len(names) != len(set(names)) or set(names) - by_name.keys():
                raise ValueError(f"{table}: lista de columnas duplicadas o desconocidas")
            source_cols = [by_name[name] for name in names]
        batches.setdefault(table, {}).setdefault(tuple(source_cols), []).extend(rows)
    missing = set(ORDER) - batches.keys()
    if missing:
        raise ValueError("Tablas esperadas sin INSERT: " + ", ".join(sorted(missing)))
    return batches


def write_data(batches, tables_cols):
    out = []
    out.append("-- Datos convertidos desde Base_Final.sql (MySQL 8.0.44) a PostgreSQL 16.")
    out.append("-- ADVERTENCIA: contiene datos personales y hashes heredados. No versionar.")
    out.append("SET client_encoding = 'UTF8';")
    out.append("SET standard_conforming_strings = on;")
    out.append("-- Desactiva triggers/FK durante la carga; requiere un rol con permiso.")
    out.append("BEGIN;")
    out.append("SET LOCAL session_replication_role = replica;")
    out.append("")
    counts = {}
    for table in ORDER:
        counts[table] = sum(map(len, batches[table].values()))
        out.append(f"-- {table}: {counts[table]} filas")
        for source_cols, batch in batches[table].items():
            columns, rows = convert_rows(table, source_cols, batch)
            for start in range(0, len(rows), 400):
                chunk = rows[start:start + 400]
                values = ",\n".join(
                    "(" + ", ".join(r[c] for c in columns) + ")" for r in chunk
                )
                out.append(f"INSERT INTO {table} ({', '.join(columns)}) VALUES\n{values};")
        out.append("")
    out.append("SET session_replication_role = origin;")
    out.append("")
    for table in ORDER:
        cols = tables_cols[table]
        id_col = next((pg_identifier(n) for n, _ in (cols or []) if pg_identifier(n) in ("id", "person_id")), None)
        if id_col:
            out.append(
                f"SELECT setval(pg_get_serial_sequence('{table}', '{id_col}'), "
                f"COALESCE(max({id_col}), 1), max({id_col}) IS NOT NULL) FROM {table};"
            )
    out.append("COMMIT;")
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

    raw = args.source.read_bytes()
    text = raw.decode("utf-8-sig")
    source_hash = hashlib.sha256(raw).hexdigest()
    print(f"Origen: {args.source.name} ({len(raw)} bytes, sha256={source_hash})")

    tables_rows = read_source_columns(text)
    try:
        data_sql, counts = write_data(read_batches(text, tables_rows), tables_rows)
    except ValueError as error:
        parser.exit(1, f"Conversión detenida: {error}\n")

    schema = schema_sql()
    schema = (
        "-- ============================================================================\n"
        "-- Base_Final_PostgreSQL.schema.sql\n"
        "-- Esquema reproducible de la Unidad 3. No contiene datos.\n"
        f"-- Origen: Base_Final.sql sha256={source_hash}\n"
        "-- ============================================================================\n\n"
        + schema
    )
    OUT_SCHEMA.write_text(schema, encoding="utf-8", newline="\n")
    OUT_DATA.write_text(data_sql, encoding="utf-8", newline="\n")
    if args.keep_full:
        OUT_FULL.write_text(schema + "\n\n" + data_sql, encoding="utf-8", newline="\n")

    manifest = {
        "source": str(args.source.name),
        "source_sha256": source_hash,
        "source_bytes": len(raw),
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
