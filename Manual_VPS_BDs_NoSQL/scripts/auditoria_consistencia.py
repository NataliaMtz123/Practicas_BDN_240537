#!/usr/bin/env python3
"""Compara referencias con volcados de MySQL y PostgreSQL sin ejecutar SQL."""

import argparse
import collections
import json
from pathlib import Path
import re


TABLES = {
    "user_id": ("tb_users", "users"),
    "seller_user_id": ("tb_users", "users"),
    "product_id": ("tb_products", "products"),
    "order_id": ("tbb_orders", "tb_orders", "orders", "tb_buyer_orders"),
    "order_item_id": ("tbd_order_items", "order_items"),
    "address_id": ("tb_user_addresses", "addresses"),
    "source_address_id": ("tb_user_addresses", "addresses"),
    "shipping_address_id": ("tb_user_addresses", "addresses"),
    "postgres_address_id": ("tb_user_addresses", "addresses"),
    "postgres_shipment_id": ("tb_shipments", "shipments"),
    "shipment_id": ("tb_shipments", "shipments"),
    "buyer_order_id": ("tb_buyer_orders",),
}
CREATE = re.compile(r"^CREATE TABLE (?:IF NOT EXISTS )?`([\w]+)`\s*\(", re.I)
PG_CREATE = re.compile(r"^CREATE TABLE public\.([\w]+)\s*\(")
INSERT = re.compile(r"^INSERT INTO `([\w]+)`\s*(?:\(([^)]*)\))?\s*VALUES\s*", re.I)
TOKEN = re.compile(r"""\s+|[bBxX]?'(?:\\.|''|[^'\\])*+'|"(?:\\.|""|[^"\\])*+"|[(),;]|[^\s(),;'"]+""")
COPY = re.compile(r"^COPY public\.([\w]+) \(([^)]+)\) FROM stdin;")
WANTED = {"id", "user_id", "buyer_id", "order_id", "seller_id", "seller_order_id",
          "buyer_order_id", "address_id", "product_id", "product_offer_id"}
RELATED_TABLES = {table for tables in TABLES.values() for table in tables} | {"tbd_products_users_providers"}


def tuples(statement, offset):
    values = []
    inside = False
    for token in TOKEN.finditer(statement, offset):
        part = token[0]
        if part == "(":
            inside = True
        elif part == ")":
            yield values
            values = []
            inside = False
        elif inside and part != "," and not part.isspace():
            if part.startswith("'") and values and re.fullmatch(r"_[A-Za-z0-9]+", values[-1]):
                values[-1] += part
            else:
                values.append(part)


def save_row(records, name, fields, values):
    selected = {
        key: int(value) if re.fullmatch(r"-?\d+", value) else value
        for key, value in zip(fields, values) if key in WANTED
    }
    if isinstance(selected.get("id"), int):
        records[name][selected["id"]] = selected


def load_dump(path):
    columns, generated, counts, records = {}, collections.defaultdict(set), collections.Counter(), collections.defaultdict(dict)
    table = None
    engine = "SQL sin formato compatible"
    date = ""
    pending = ""
    copy_table = None
    with path.open(encoding="utf-8-sig", errors="replace") as source:
        for line in source:
            if copy_table:
                if line.rstrip("\r\n") == r"\.":
                    copy_table = None
                else:
                    counts[copy_table] += 1
                    if copy_table in RELATED_TABLES:
                        save_row(records, copy_table, copy_fields, line.rstrip("\r\n").split("\t"))
                continue
            copy = COPY.match(line)
            if copy:
                copy_table, copy_fields = copy[1], copy[2].lower().split(", ")
                columns[copy_table] = copy_fields
                continue
            if "MySQL dump" in line or "ENGINE=InnoDB" in line:
                engine = "MySQL"
            if "PostgreSQL" in line and engine != "MySQL":
                engine = "PostgreSQL"
            if line.startswith("-- Dump completed on "):
                date = line.removeprefix("-- Dump completed on ").strip()
            match = CREATE.match(line)
            if match:
                table = match[1].lower()
                columns[table] = []
                continue
            pg_match = PG_CREATE.match(line)
            if pg_match:
                columns[pg_match[1]] = []
                continue
            if table:
                column = re.match(r"\s+`([\w]+)`\s+", line)
                if column:
                    name = column[1].lower()
                    columns[table].append(name)
                    if "GENERATED ALWAYS" in line.upper():
                        generated[table].add(name)
                if line.startswith(")"):
                    table = None
            if not pending and not INSERT.match(line):
                continue
            pending += line.rstrip("\r\n")
            if not pending.endswith(";"):
                continue
            match = INSERT.match(pending)
            name = match[1].lower()
            fields = [field.strip().strip("`").lower() for field in match[2].split(",")] if match[2] else columns.get(name, [])
            for values in tuples(pending, match.end()):
                counts[name] += 1
                if name not in RELATED_TABLES:
                    continue
                actual_fields = fields
                if not match[2] and len(values) != len(fields):
                    actual_fields = [field for field in fields if field not in generated[name]]
                if len(values) != len(actual_fields):
                    raise ValueError(f"{path.name}: columnas incompletas en {name}")
                save_row(records, name, actual_fields, values)
            pending = ""
    if pending:
        raise ValueError(f"{path.name}: INSERT sin terminar")
    return {"engine": engine, "date": date, "tables": dict.fromkeys(columns, 0) | dict(counts)}, records


def bson(value):
    if isinstance(value, dict) and len(value) == 1:
        kind, content = next(iter(value.items()))
        return kind, int(content) if kind in {"$numberInt", "$numberLong"} else content
    return type(value).__name__, value


def assess(source, records, namespace):
    rows = []
    for collection, group in source.items():
        for document in group["documents"]:
            root = {r["key"]: bson(r["value"])[1] for r in document["references"] if "." not in r["field"]}
            for ref in document["references"]:
                key = ref["key"]
                kind, value = bson(ref["value"])
                targets = [table for table in TABLES[key] if table in namespace]
                matches = [table for table in targets if isinstance(value, int) and value in records.get(table, {})]
                state = "PENDIENTE DE VERIFICACIÓN"
                evidence = "La existencia por ID no prueba identidad."
                if value is None:
                    evidence = "Referencia nula. Confirmar si la relación es opcional."
                elif kind not in {"$numberInt", "$numberLong"}:
                    state, evidence = "TIPO DE DATO INCOMPATIBLE", "Se esperaba un identificador BSON entero."
                elif not targets:
                    state, evidence = "ENTIDAD NO IDENTIFICADA", "El candidato no contiene una tabla aplicable."
                elif not matches and key == "order_id" and targets == ["tb_buyer_orders"]:
                    state, evidence = "ENTIDAD NO IDENTIFICADA", "Solo hay órdenes de vendedor; falta probar el origen de la orden general."
                elif not matches:
                    state, evidence = "HUÉRFANA", "El identificador no aparece en el candidato."
                elif key in {"address_id", "source_address_id", "postgres_address_id"} and document.get("kind") != "shipping":
                    owner = records[matches[0]][value].get("user_id")
                    if owner is not None and root.get("user_id") is not None:
                        if owner == root["user_id"]:
                            evidence = "ID y titular coinciden; falta corroborar el origen o un atributo independiente."
                        else:
                            state, evidence = "IDENTIDAD NO COINCIDENTE", "El titular de la dirección difiere."
                elif key == "order_id":
                    general = next((t for t in matches if t != "tb_buyer_orders"), None)
                    if general:
                        row = records[general][value]
                        owner = row.get("user_id", row.get("buyer_id"))
                        if owner is not None and root.get("user_id") is not None:
                            if owner == root["user_id"]:
                                state, evidence = "VÁLIDA", "Coinciden la orden general y su comprador."
                            else:
                                state, evidence = "IDENTIDAD NO COINCIDENTE", "La orden general pertenece a otro comprador."
                rows.append({
                    "collection": collection, "document": bson(document["id"])[1],
                    "field": ref["field"], "value": value, "type": kind,
                    "candidate_tables": targets, "matched_tables": matches, "column": "id",
                    "exists": bool(matches), "state": state, "identity_evidence": evidence,
                    "next_step": "Conservar referencia." if state == "VÁLIDA" else "Corroborar fuente y relación antes de migrar.",
                })
    return rows


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("references", type=Path)
    parser.add_argument("output", type=Path, help="Directorio privado para resultados")
    parser.add_argument("dumps", type=Path, nargs="+")
    args = parser.parse_args()
    source = json.loads(args.references.read_text(encoding="utf-8"))
    args.output.mkdir(parents=True, exist_ok=True)
    results = []
    markdown = [
        "# Comparación de respaldos",
        "",
        "La coincidencia numérica mide cobertura. La columna «Válidas» exige evidencia adicional.",
        "",
        "| Archivo | Motor | Fecha del volcado | Tablas | Filas | IDs encontrados | Válidas | Huérfanas | Sin tabla |",
        "|---|---|---|---:|---:|---:|---:|---:|---:|",
    ]
    for path in sorted(set(args.dumps)):
        try:
            profile, records = load_dump(path)
        except ValueError as error:
            results.append({"source": str(path), "error": str(error)})
            continue
        rows = assess(source, records, profile["tables"])
        totals = collections.Counter(row["state"] for row in rows)
        found = sum(row["exists"] for row in rows)
        results.append({"source": str(path), **profile, "numeric_matches": found, "totals": totals, "references": rows})
        markdown.append(
            f"| {path.name} | {profile['engine']} | {profile['date'] or 'Sin fecha interna'} | "
            f"{len(profile['tables'])} | {sum(profile['tables'].values())} | {found} | "
            f"{totals['VÁLIDA']} | {totals['HUÉRFANA']} | {totals['ENTIDAD NO IDENTIFICADA']} |"
        )
    (args.output / "comparacion.md").write_text("\n".join(markdown) + "\n", encoding="utf-8")
    (args.output / "consistencia.json").write_text(json.dumps(results, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
