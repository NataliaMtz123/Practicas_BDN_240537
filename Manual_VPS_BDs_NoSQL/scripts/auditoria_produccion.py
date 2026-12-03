#!/usr/bin/env python3
"""Auditoría de solo lectura de referencias SQL–MongoDB en db_test/ecommerce."""

import json
import os
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

import psycopg
from pymongo import MongoClient

EXPECTED = {
    "col_logs": "collection",
    "col_products_reviews": "collection",
    "col_shipment_tracking": "collection",
    "col_users_adress": "collection",
    "vw_logs_denied": "view",
    "vw_public_reviews": "view",
    "vw_seller_reviews": "view",
    "vw_shipments_in_transit": "view",
    "vw_user_addresses": "view",
    "system.views": "collection",
}
TABLES = {"tb_buyer_orders", "tb_logs", "tb_products", "tb_users"}


def audit(pg_dsn, mongo_uri):
    report = {"environment": "production", "generated_at": datetime.now(timezone.utc).isoformat(),
              "tables": {}, "mongo_catalog": [], "collections": {}, "references": [],
              "views": {}, "validators": {}, "indexes": {}, "explain": {}, "duplicates": {}, "audit": {}}
    with psycopg.connect(pg_dsn, connect_timeout=8) as pg, pg.cursor() as cursor:
        cursor.execute("""SELECT tablename FROM pg_tables WHERE schemaname='public' ORDER BY tablename""")
        table_names = {row[0] for row in cursor.fetchall()}
        report["tables"]["names"] = sorted(table_names)
        report["tables"]["exactly_four"] = table_names == TABLES
        report["tables"]["counts"] = {}
        for table in sorted(TABLES):
            cursor.execute(f'SELECT COUNT(*) FROM public."{table}"')
            report["tables"]["counts"][table] = cursor.fetchone()[0]
        cursor.execute("SELECT id FROM public.tb_users")
        users = {row[0] for row in cursor.fetchall()}
        cursor.execute("SELECT id, sku FROM public.tb_products")
        products = {row[0]: row[1] for row in cursor.fetchall()}
        cursor.execute("SELECT id, seller_id, fulfillment_status FROM public.tb_buyer_orders")
        orders = {row[0]: {"seller_id": row[1], "status": row[2]} for row in cursor.fetchall()}

    mongo = MongoClient(mongo_uri, serverSelectionTimeoutMS=8000)
    db = mongo["db_test"]
    infos = {item["name"]: item for item in db.list_collections()}
    actual_names = set(infos)
    report["mongo_catalog"] = [{"name": name, "type": infos[name]["type"]}
                               for name in sorted(actual_names)]
    report["mongo_catalog_exact"] = actual_names == set(EXPECTED) and all(
        infos[name]["type"] == EXPECTED[name] for name in EXPECTED)

    refs = []
    docs_by_collection = {}
    for name in ("col_users_adress", "col_products_reviews", "col_shipment_tracking"):
        docs = list(db[name].find({}))
        docs_by_collection[name] = docs
        report["collections"][name] = {"count": len(docs), "minimum_met": len(docs) >= 10}
        duplicate_fields = {"col_users_adress": ("address_id",),
                            "col_products_reviews": ("review_id",),
                            "col_shipment_tracking": ("shipment_id", "tracking_number")}[name]
        duplicate_counts = {}
        for field in duplicate_fields:
            values = [doc.get(field) for doc in docs]
            duplicate_counts[field] = len(values) - len(set(values))
        report["duplicates"][name] = duplicate_counts

    def check(collection, document, field, value, allowed, expected=None):
        valid = value in allowed
        refs.append({"collection": collection, "document_id": str(document.get("_id")),
                     "field": field, "value": value, "valid": valid,
                     "expected": expected if expected is not None else "SQL identifier exists"})

    for doc in docs_by_collection["col_users_adress"]:
        check("col_users_adress", doc, "user_id", doc.get("user_id"), users)
    for doc in docs_by_collection["col_products_reviews"]:
        check("col_products_reviews", doc, "user_id", doc.get("user_id"), users)
        check("col_products_reviews", doc, "product_id", doc.get("product_id"), set(products),
              {"id": doc.get("product_id"), "sku": doc.get("product_sku")})
        if doc.get("product_id") in products:
            refs[-1]["valid"] = refs[-1]["valid"] and products[doc["product_id"]] == doc.get("product_sku")
            refs[-1]["expected"] = {"id": doc["product_id"], "sku": products[doc["product_id"]]}
    for doc in docs_by_collection["col_shipment_tracking"]:
        order_id = doc.get("seller_order_id")
        order = orders.get(order_id)
        check("col_shipment_tracking", doc, "seller_order_id", order_id, set(orders))
        seller = doc.get("seller_user_id")
        refs.append({"collection": "col_shipment_tracking", "document_id": str(doc.get("_id")),
                     "field": "seller_user_id == tb_buyer_orders.seller_id", "value": seller,
                     "valid": order is not None and seller == order["seller_id"],
                     "expected": order["seller_id"] if order else None})
        refs.append({"collection": "col_shipment_tracking", "document_id": str(doc.get("_id")),
                     "field": "order_status == tb_buyer_orders.fulfillment_status", "value": doc.get("order_status"),
                     "valid": order is not None and doc.get("order_status") == order["status"],
                     "expected": order["status"] if order else None})
        if order_id == 10 or (order and order["status"] == "Canceled"):
            refs.append({"collection": "col_shipment_tracking", "document_id": str(doc.get("_id")),
                         "field": "canceled order exclusion", "value": order_id, "valid": False,
                         "expected": "no shipment for canceled order"})

    report["references"] = refs
    report["reference_summary"] = {"evaluated": len(refs),
        "valid": sum(ref["valid"] for ref in refs), "invalid": sum(not ref["valid"] for ref in refs),
        "non_verifiable": 0, "incompatible_types": sum(type(ref["value"]) is not int for ref in refs
            if ref["field"] in {"user_id", "product_id", "seller_order_id"})}

    for name in ("vw_logs_denied", "vw_public_reviews", "vw_seller_reviews",
                 "vw_shipments_in_transit", "vw_user_addresses"):
        report["views"][name] = db[name].count_documents({}) if name in actual_names else None
    report["audit"]["total_events"] = db.col_logs.count_documents({})
    report["audit"]["graphql_events"] = db.col_logs.count_documents({"source": "graphql"})
    report["audit"]["graphql_with_source_ip"] = db.col_logs.count_documents(
        {"source": "graphql", "source_ip": {"$type": "string"}})
    report["audit"]["graphql_without_source_ip"] = db.col_logs.count_documents(
        {"source": "graphql", "$or": [{"source_ip": None}, {"source_ip": {"$exists": False}}]})
    report["audit"]["graphql_status_counts"] = {
        row["_id"]: row["count"] for row in db.col_logs.aggregate([
            {"$match": {"source": "graphql"}},
            {"$group": {"_id": "$operation_status", "count": {"$sum": 1}}}
        ])}
    for name in ("col_users_adress", "col_products_reviews", "col_shipment_tracking", "col_logs"):
        options = infos[name].get("options", {}) if name in infos else {}
        validator = options.get("validator", {}).get("$jsonSchema", {})
        report["validators"][name] = {"exists": bool(validator),
            "strict": options.get("validationLevel") == "strict",
            "error": options.get("validationAction") == "error",
            "required": validator.get("required", [])}
        report["indexes"][name] = [{"name": index["name"],
            "keys": list(index["key"].items()), "unique": index.get("unique", False)}
            for index in db[name].list_indexes()]

    probes = {
        "col_users_adress": ({"user_id": 6, "status": True}, "user_id_1_status_1"),
        "col_products_reviews": ({"product_id": 9, "status": True}, "product_id_1_status_1"),
        "col_shipment_tracking": ({"seller_order_id": 4}, "seller_order_id_1"),
    }
    for collection, (filter_doc, _) in probes.items():
        plan = db.command("explain", {"find": collection, "filter": filter_doc,
                                      "limit": 10}, verbosity="executionStats")
        stats = plan.get("executionStats", {})
        report["explain"][collection] = {"winningPlan": plan.get("queryPlanner", {}).get("winningPlan"),
            "nReturned": stats.get("nReturned"), "totalDocsExamined": stats.get("totalDocsExamined"),
            "totalKeysExamined": stats.get("totalKeysExamined")}
    report["provenance"] = {
        "sql_direct": ["user_id", "product_id", "product_sku", "seller_order_id", "seller_user_id", "order_status"],
        "documentary_demo": ["address attributes", "review comment", "rating", "carrier", "tracking number", "events", "simulation_only"],
        "verified_purchase": all(doc.get("verified_purchase") is False
                                  for doc in docs_by_collection["col_products_reviews"]),
        "canceled_order_shipments": sum(doc.get("seller_order_id") == 10
                                         for doc in docs_by_collection["col_shipment_tracking"]),
    }
    report["result"] = "success" if report["tables"]["exactly_four"] and report["mongo_catalog_exact"] and \
        report["reference_summary"]["invalid"] == 0 and all(
            report["collections"][name]["minimum_met"] for name in docs_by_collection) else "error"
    mongo.close()
    return report


if __name__ == "__main__":
    result = audit(os.environ["AUDIT_POSTGRES_DSN"], os.environ["AUDIT_MONGO_URI"])
    output = Path(os.environ.get("AUDIT_REPORT", "auditoria/MANIFIESTO_CONSISTENCIA_PRODUCCION.json"))
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(result, ensure_ascii=False, indent=2, default=str) + "\n", encoding="utf-8")
    print(json.dumps({"result": result["result"], "tables": result["tables"],
                      "collections": result["collections"], "reference_summary": result["reference_summary"],
                      "views": result["views"], "audit": result["audit"],
                      "provenance": result["provenance"]}, ensure_ascii=False))
