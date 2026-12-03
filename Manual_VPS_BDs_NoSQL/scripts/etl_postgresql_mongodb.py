#!/usr/bin/env python3
"""Materializa registros SQL autorizados y verifica una proyección BSON reproducible."""

import argparse
from collections import Counter
from datetime import datetime, timezone
from hashlib import sha256
import json
import os
from pathlib import Path
import sys
from uuid import uuid4

from bson import json_util
from bson.codec_options import CodecOptions
import psycopg
from psycopg.rows import dict_row
from pymongo import MongoClient


DIRECT_FIELDS = {
    "col_users_adress": {"user_id": "public.tb_users.id"},
    "col_products_reviews": {"user_id": "public.tb_users.id", "product_id": "public.tb_products.id",
                             "product_sku": "public.tb_products.sku"},
    "col_shipment_tracking": {"seller_order_id": "public.tb_buyer_orders.id",
                              "seller_user_id": "public.tb_buyer_orders.seller_id",
                              "order_status": "public.tb_buyer_orders.fulfillment_status"},
}
TABLES = {"public.tb_users", "public.tb_products", "public.tb_buyer_orders", "public.tb_logs"}
DEMO_DATE = datetime(2026, 1, 1, tzinfo=timezone.utc)
DEMO_REVIEWS = ((2, 1, 5), (6, 5, 4), (10, 9, 5))
DEMO_SELLER_ORDERS = (1, 2, 3, 5, 6, 7, 9)
STATUS_MAP = {"Pending": "pending", "Accepted": "preparing", "Preparing": "preparing",
              "Sent": "in_transit", "Delivered": "delivered", "Canceled": "canceled",
              "Returned": "returned"}


def digest(document):
    payload = {key: value for key, value in document.items() if key != "etl_hash"}
    canonical = json_util.dumps(payload, sort_keys=True, separators=(",", ":"),
                                json_options=json_util.CANONICAL_JSON_OPTIONS)
    return sha256(canonical.encode()).hexdigest()


def fixture(document_id, direct, complementary, derived=None):
    for field, value in direct.items():
        if field.endswith("_id") and (type(value) is not int or not 1 <= value <= 2**31 - 1):
            raise ValueError(f"Identificador BSON Int32 inválido en {field}")
    document = {"_id": document_id, **direct, **(derived or {}), **complementary,
                "demo": True, "creation_date": DEMO_DATE, "last_update": DEMO_DATE}
    document["etl_hash"] = digest(document)
    return document


def extract(connection, report):
    with connection.cursor() as cur:
        cur.execute("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY")
        cur.execute("SELECT current_database() AS db, transaction_timestamp() AS extracted_at")
        source = cur.fetchone()
        report["source_database"] = source["db"]
        report["extracted_at"] = source["extracted_at"].isoformat()
        cur.execute("""SELECT n.nspname || '.' || c.relname AS name
                       FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
                       WHERE c.relkind IN ('r', 'p', 'f')
                         AND n.nspname NOT IN ('pg_catalog', 'information_schema')
                         AND n.nspname !~ '^pg_' ORDER BY name""")
        names = {row["name"] for row in cur}
        if names != TABLES:
            raise ValueError("ecommerce debe contener exclusivamente las cuatro tablas autorizadas")
        counts = {}
        for table in sorted(TABLES):
            cur.execute(f"SELECT count(*) AS count FROM {table}")
            counts[table] = cur.fetchone()["count"]
        report["source_table_counts"] = counts
        cur.execute("SELECT id FROM public.tb_users ORDER BY id")
        users = {row["id"] for row in cur}
        cur.execute("SELECT id, sku FROM public.tb_products")
        products = {row["id"]: row["sku"] for row in cur}
        cur.execute("""SELECT o.id, o.seller_id, o.fulfillment_status
                       FROM public.tb_buyer_orders o JOIN public.tb_users seller ON seller.id=o.seller_id""")
        orders = {row["id"]: row for row in cur}
        if len(orders) != counts["public.tb_buyer_orders"]:
            raise ValueError("Hay órdenes sin vendedor relacional")
        addresses = [
            fixture(f"demo:address:user:{user}", {"user_id": user},
                    {"address_id": f"demo-address-{user}", "street": "Calle de prueba",
                     "exterior_number": str(user), "interior_number": None, "neighborhood": "Colonia de prueba",
                     "city": "Municipio de prueba", "state": "Puebla", "postal_code": "00000",
                     "country": "MX", "status": True})
            for user in sorted(users)
        ]
        reviews = []
        for user, product, rating in DEMO_REVIEWS:
            if user not in users or product not in products:
                raise ValueError("Falta una referencia SQL para la reseña de demostración")
            reviews.append(fixture(
                f"demo:review:{user}:{product}", {"user_id": user, "product_id": product, "product_sku": products[product]},
                {"review_id": f"demo-review-{user}-{product}", "rating": rating,
                 "comment": "Reseña documental de demostración", "verified_purchase": False, "status": True},
            ))
        shipments = []
        for key in DEMO_SELLER_ORDERS:
            if key not in orders:
                raise ValueError("Falta una orden de vendedor para el seguimiento de demostración")
            order = orders[key]
            shipments.append(fixture(
                f"demo:shipment:seller-order:{key}",
                {"seller_order_id": key, "seller_user_id": order["seller_id"], "order_status": order["fulfillment_status"]},
                {"shipment_id": f"demo-shipment-{key}", "tracking_number": f"DEMO-240537-{key}",
                 "carrier": "Transportista de prueba", "estimated_delivery": None,
                 "events": [{"sequence_no": 1, "occurred_at": DEMO_DATE, "status": "preparing"}]},
                {"status": STATUS_MAP[order["fulfillment_status"]]},
            ))
        return dict(zip(DIRECT_FIELDS, (addresses, reviews, shipments), strict=True))


def write_log(db, actor, role, operation, status, name, document_id, description, previous=None, new=None):
    db.col_logs.insert_one({
        "_id": str(uuid4()), "timestamp": datetime.now(timezone.utc), "source": "etl",
        "operation": operation, "authenticated_user": actor, "role": role, "collection": name,
        "document_id": document_id, "description": description, "operation_status": status,
        "previous_data": {"etag": previous} if previous else None,
        "new_data": {"etag": new} if new else None,
    })


def compare(expected, existing):
    if existing is None:
        return "create"
    if existing.get("etl_hash") != digest(existing):
        return "conflict"
    return "unchanged" if existing["etl_hash"] == expected["etl_hash"] else "update"


def run(target, snapshots, report, mode):
    metadata = {item["name"]: item for item in target.list_collections()}
    required_collections = (*DIRECT_FIELDS, "col_logs") if mode == "apply" else tuple(DIRECT_FIELDS)
    for name in required_collections:
        item = metadata.get(name, {})
        if item.get("type") != "collection" or not item.get("options", {}).get("validator"):
            raise ValueError(f"Se requiere colección nativa validada: {name}")
    plan = []
    report["unexpected_documents"] = {}
    for name, docs in snapshots.items():
        direct = DIRECT_FIELDS[name]
        existing = {doc["_id"]: doc for doc in target[name].find()}
        expected = {doc["_id"]: doc for doc in docs}
        unexpected = set(existing) - expected.keys()
        if unexpected:
            report["unexpected_documents"][name] = sorted(map(str, unexpected))
        for document_id, doc in expected.items():
            old = existing.get(document_id)
            decision = compare(doc, old)
            entry = {
                "collection": name, "document_id": document_id,
                "direct_fields": direct,
                "derived_fields": {"status": "normalización de order_status"} if name == "col_shipment_tracking" else {},
                "complementary_fields": sorted(set(doc) - direct.keys() - {"_id", "etl_hash", "demo"}
                                               - ({"status"} if name == "col_shipment_tracking" else set())),
                "document_identity": "Identificador documental estable de la fixture MongoDB",
                "references": [
                    {"field": field, "target": target, "id": doc[field]}
                    for field, target in direct.items() if field.endswith("_id") or field == "seller_order_id"
                ] + ([{"field": "seller_user_id", "target": "public.tb_users.id",
                       "id": doc["seller_user_id"]}] if name == "col_shipment_tracking" else []),
                "projected_document_sha256": doc["etl_hash"], "demo": doc["demo"],
                "sql_validation": "verified", "load_status": decision,
            }
            report["entries"].append(entry)
            plan.append((name, doc, old, entry))
    if report["unexpected_documents"] or any(entry["load_status"] == "conflict" for _, _, _, entry in plan):
        raise ValueError("Hay documentos ajenos o ediciones directas; no se sobrescribió ningún documento")
    if mode == "verify":
        if any(entry["load_status"] != "unchanged" for _, _, _, entry in plan):
            raise ValueError("MongoDB todavía difiere de la instantánea PostgreSQL")
        return
    if mode == "dry-run":
        return
    auth = target.command("connectionStatus")["authInfo"]
    if len(auth["authenticatedUsers"]) != 1:
        raise ValueError("El ETL necesita un usuario MongoDB autenticado y atribuible")
    actor = auth["authenticatedUsers"][0]["user"]
    role = ",".join(sorted(r["role"] for r in auth["authenticatedUserRoles"]))
    for name, doc, old, entry in plan:
        decision = entry["load_status"]
        if decision == "unchanged":
            continue
        operation = "Create" if decision == "create" else "Update"
        previous = old["etl_hash"] if old else None
        log_args = (name, doc["_id"], report["run_id"], previous, doc["etl_hash"])
        write_log(target, actor, role, operation, "pending", *log_args)
        try:
            if old is None:
                target[name].insert_one(doc)
            elif target[name].replace_one(old, doc).matched_count != 1:
                raise ValueError(f"Conflicto concurrente en {name}/{doc['_id']}")
        except Exception:
            entry["load_status"] = "error"
            write_log(target, actor, role, operation, "error", *log_args)
            raise
        entry["load_status"] = "created" if old is None else "updated"
        write_log(target, actor, role, operation, "success", *log_args)

    for name, docs in snapshots.items():
        final = {doc["_id"]: doc for doc in target[name].find()}
        if final.keys() != {doc["_id"] for doc in docs} or any(
            compare(doc, final[doc["_id"]]) != "unchanged" for doc in docs
        ):
            raise ValueError(f"La verificación posterior difiere en {name}")
        write_log(target, actor, role, "Read", "success", name, None, report["run_id"])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--apply", action="store_true")
    mode.add_argument("--verify", action="store_true")
    parser.add_argument("--manifest", type=Path, required=True)
    parser.add_argument("--environment-label", default="unspecified")
    args = parser.parse_args()
    action = "apply" if args.apply else "verify" if args.verify else "dry-run"
    report = {"run_id": str(uuid4()), "mode": action, "environment": args.environment_label,
              "target_database": "db_test", "entries": []}
    try:
        with psycopg.connect(os.environ["ETL_POSTGRES_DSN"], row_factory=dict_row, connect_timeout=8) as pg:
            snapshots = extract(pg, report)
        with MongoClient(os.environ["ETL_MONGO_URI"], serverSelectionTimeoutMS=8000) as mongo:
            target = mongo.get_database("db_test", codec_options=CodecOptions(tz_aware=True))
            run(target, snapshots, report, action)
        report["result"] = "success"
    except Exception as error:
        report["result"] = "error"
        report["error"] = str(error) if type(error) is ValueError else type(error).__name__
    report["counts"] = dict(Counter(entry["collection"] for entry in report["entries"]))
    args.manifest.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({key: report[key] for key in ("result", "mode", "counts")}), file=sys.stdout)
    return 0 if report["result"] == "success" else 1


if __name__ == "__main__":
    sys.exit(main())
