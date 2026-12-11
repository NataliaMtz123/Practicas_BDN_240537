#!/usr/bin/env python3
"""Read-only, redacted cross-reference check for the preserved Unit 2 dataset.

Run on the VPS host with Docker access. It uses the Unit 2 PostgreSQL and
MongoDB container environments for authentication and emits only stable hashes
of Mongo document IDs plus reference outcomes. It never prints credentials,
names, addresses, review text, or log payloads.
"""

from __future__ import annotations

import argparse
from datetime import datetime, timezone
import json
import re
import subprocess
from pathlib import Path


MONGO_SCRIPT = r"""
var u = encodeURIComponent(process.env.MONGO_INITDB_ROOT_USERNAME);
var p = encodeURIComponent(process.env.MONGO_INITDB_ROOT_PASSWORD);
var conn = connect('mongodb://' + u + ':' + p + '@127.0.0.1:27017/admin?authSource=admin');
var db = conn.getSiblingDB('db_test');
var crypto = require('crypto');
function clean(name, projection, fields) {
  return db.getCollection(name).find({}, projection).toArray().map(d => {
    var row = { document_id_sha256: crypto.createHash('sha256').update(String(d._id)).digest('hex') };
    fields.forEach(k => { if (d[k] !== undefined) row[k] = d[k]; });
    return row;
  });
}
print(JSON.stringify({
  addresses: clean('col_users_adress', {_id:1,user_id:1}, ['user_id']),
  reviews: clean('col_products_reviews', {_id:1,user_id:1,product_id:1,product_sku:1,verified_purchase:1}, ['user_id','product_id','product_sku','verified_purchase']),
  tracking: clean('col_shipment_tracking', {_id:1,seller_order_id:1,seller_user_id:1,order_id:1}, ['seller_order_id','seller_user_id','order_id']),
  logs_count: db.getCollection('col_logs').countDocuments({})
}));
"""


def docker_output(args: list[str], label: str) -> str:
    try:
        result = subprocess.run(args, check=True, capture_output=True, text=True, timeout=90)
    except (subprocess.CalledProcessError, subprocess.TimeoutExpired, OSError) as exc:
        # Do not echo command output: it can contain database details.
        raise RuntimeError(f"No se pudo consultar {label}; revise disponibilidad y permisos.") from exc
    return result.stdout.strip()


def psql_rows(container: str, database: str, query: str, columns: int) -> list[list[str]]:
    shell_query = (
        'psql -U "$POSTGRES_USER" -d ' + database
        + ' -A -t -F "|" -c "' + query + '"'
    )
    raw = docker_output(["docker", "exec", container, "sh", "-lc", shell_query], "PostgreSQL U2")
    rows = []
    for line in raw.splitlines():
        cells = line.split("|")
        if len(cells) != columns:
            raise RuntimeError("Respuesta SQL con formato inesperado; reporte cancelado.")
        rows.append(cells)
    return rows


def mongo_docs(container: str) -> dict:
    raw = docker_output(["docker", "exec", container, "mongosh", "--quiet", "--eval", MONGO_SCRIPT], "MongoDB U2")
    try:
        # mongosh may print its connection notice; take the final JSON line.
        return json.loads(raw.splitlines()[-1])
    except (IndexError, json.JSONDecodeError) as exc:
        raise RuntimeError("MongoDB U2 devolvio un resultado no interpretable.") from exc


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--postgres-container", default="natalia-nosql-postgres-1")
    parser.add_argument("--mongo-container", default="natalia-nosql-mongodb-1")
    parser.add_argument("--database", default="ecommerce")
    parser.add_argument("--out", type=Path, help="Archivo de salida JSON; por omision imprime por stdout")
    args = parser.parse_args()
    if not re.fullmatch(r"[A-Za-z0-9_]+", args.database):
        parser.error("El nombre de base contiene caracteres no permitidos.")

    users = {row[0] for row in psql_rows(args.postgres_container, args.database, "SELECT id FROM tb_users ORDER BY id", 1)}
    products = {(row[0], row[1]) for row in psql_rows(args.postgres_container, args.database, "SELECT id, sku FROM tb_products ORDER BY id", 2)}
    orders = {row[0]: row[1] for row in psql_rows(args.postgres_container, args.database, "SELECT id, seller_id FROM tb_buyer_orders ORDER BY id", 2)}
    seller_fks = psql_rows(
        args.postgres_container,
        args.database,
        "SELECT conname, pg_get_constraintdef(oid) FROM pg_constraint WHERE conrelid='tb_buyer_orders'::regclass AND contype='f' ORDER BY conname",
        2,
    )
    docs = mongo_docs(args.mongo_container)

    address_results = []
    for row in docs["addresses"]:
        user_id = str(row.get("user_id", ""))
        address_results.append({
            "document_id_sha256": row["document_id_sha256"],
            "reference_fields": ["user_id"],
            "reference": "VALID_U2_USER" if user_id in users else "NO_U2_USER_MATCH",
            "reason": "user_id exists in U2 tb_users" if user_id in users else "user_id has no matching U2 user row",
            "action": "PRESERVED; no U3 relationship inferred",
        })

    review_results = []
    for row in docs["reviews"]:
        author = str(row.get("user_id", ""))
        product_id = str(row.get("product_id", ""))
        sku = str(row.get("product_sku", ""))
        author_ok = author in users
        product_ok = (product_id, sku) in products
        verified_purchase = row.get("verified_purchase")
        review_results.append({
            "document_id_sha256": row["document_id_sha256"],
            "reference_fields": ["user_id", "product_id", "product_sku"],
            "author_reference": "VALID_U2_USER" if author_ok else "NO_U2_USER_MATCH",
            "product_reference": "VALID_U2_PRODUCT_ID_AND_SKU" if product_ok else "NO_U2_ID_AND_SKU_MATCH",
            "purchase_reference": "NOT_APPLICABLE_FALSE" if verified_purchase is False else "REQUIRES_ORDER_ITEM_REVIEW",
            "reason": "U2 author row exists and product id plus SKU identify the same U2 product row" if author_ok and product_ok else "U2 author or product identity did not fully match",
            "action": "PRESERVED; no U3 relationship inferred",
        })

    tracking_results = []
    for row in docs["tracking"]:
        order_id = str(row.get("seller_order_id", ""))
        seller = str(row.get("seller_user_id", ""))
        order_seller = orders.get(order_id)
        reference_ok = order_seller is not None and seller == order_seller and seller in users
        tracking_results.append({
            "document_id_sha256": row["document_id_sha256"],
            "reference_fields": ["seller_order_id", "seller_user_id"],
            "reference": "VALID_U2_SELLER_ORDER_AND_SELLER" if reference_ok else "UNRESOLVED_OR_MISMATCHED",
            "reason": "seller_order_id maps to U2 tb_buyer_orders.id and seller_user_id matches its seller_id" if reference_ok else "U2 order or seller reference did not fully match",
            "u3_order_id_present": row.get("order_id") is not None,
            "action": "PRESERVED; never map seller_order_id to U3 order_id",
        })

    report = {
        "generated_at_utc": datetime.now(timezone.utc).isoformat(),
        "mode": "read_only",
        "source": {"postgres_database": args.database, "mongo_database": "db_test"},
        "privacy": "Only SHA-256 document ID fingerprints and reference outcomes are emitted.",
        "postgres_u2": {
            "users": len(users),
            "products": len(products),
            "buyer_orders": len(orders),
            "buyer_order_foreign_keys": [{"name": name, "definition": definition} for name, definition in seller_fks],
        },
        "collections": {
            "col_users_adress": {"total": len(address_results), "valid_u2_user": sum(x["reference"] == "VALID_U2_USER" for x in address_results), "documents": address_results},
            "col_products_reviews": {"total": len(review_results), "valid_u2_author": sum(x["author_reference"] == "VALID_U2_USER" for x in review_results), "valid_u2_product_id_and_sku": sum(x["product_reference"] == "VALID_U2_PRODUCT_ID_AND_SKU" for x in review_results), "documents": review_results},
            "col_shipment_tracking": {"total": len(tracking_results), "valid_u2_order_and_seller": sum(x["reference"] == "VALID_U2_SELLER_ORDER_AND_SELLER" for x in tracking_results), "u3_order_id_present": sum(x["u3_order_id_present"] for x in tracking_results), "documents": tracking_results},
            "col_logs": {"total": docs["logs_count"], "classification": "Historical actor IDs are retained; current-user equivalence is not required."},
        },
        "u3_association": "Not inferred from numeric ID equality. U3 application queries filter source to api/graphql/simulation/isolated_test.",
    }
    serialized = json.dumps(report, ensure_ascii=False, indent=2) + "\n"
    if args.out:
        args.out.write_text(serialized, encoding="utf-8")
    else:
        print(serialized, end="")


if __name__ == "__main__":
    main()
