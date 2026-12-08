"""Pruebas HTTP con datos académicos nuevos. Las contraseñas se leen de un JSON privado."""

import argparse
from datetime import datetime, timezone
import json
from pathlib import Path
import secrets
import time
from urllib.error import HTTPError
from urllib.request import Request, urlopen
from uuid import uuid4


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--rest", required=True)
    parser.add_argument("--graphql", required=True)
    parser.add_argument("--fault-rest", help="REST aislada configurada con MongoDB no disponible")
    parser.add_argument("--identities", required=True, type=Path)
    parser.add_argument("--out", required=True, type=Path)
    args = parser.parse_args()
    credentials = json.loads(args.identities.read_text(encoding="utf8"))
    run = uuid4().hex[:10]
    tokens, users, evidence = {}, {}, {}
    api = args.rest.rstrip("/") + "/api/v1"

    def check(case, actor, method, path, expected, payload=None, verify=None, base=None, token=None):
        data = None
        if payload is not None:
            data = payload.encode() if isinstance(payload, str) else json.dumps(payload).encode()
        headers = {"Content-Type": "application/json"}
        bearer = token if token is not None else tokens.get(actor)
        if bearer:
            headers["Authorization"] = "Bearer " + bearer
        request = Request((base or api) + path, data, headers, method=method)
        try:
            with urlopen(request, timeout=25) as response:
                status, rid, body = response.status, response.headers.get("x-request-id"), response.read()
        except HTTPError as error:
            status, rid, body = error.code, error.headers.get("x-request-id"), error.read()
        view = json.loads(body) if body else {}
        assertion_error = None
        try:
            ok = status == expected and (verify is None or bool(verify(view)))
        except (KeyError, TypeError, ValueError) as error:
            ok = False
            assertion_error = type(error).__name__
        row = {
            "actor": actor, "method": method, "path": path, "expected_http": expected,
            "actual_http": status, "request_id": rid, "assertion_passed": ok,
            "error_code": view.get("error", {}).get("code"),
            "assertion_error": assertion_error,
            "graphql_codes": [err.get("extensions", {}).get("code") for err in view.get("errors", [])],
            "at": datetime.now(timezone.utc).isoformat(),
        }
        evidence.setdefault(case, []).append(row)
        print(f'{case} {actor} {method} {status} {"OK" if ok else "FALLO"}', flush=True)
        args.out.write_text(json.dumps({"run": run, "checks": evidence}, indent=2), encoding="utf8")
        return view, rid, ok

    def rest(case, actor, path, verify=None, expected=200):
        return check(case, actor, "GET", path, expected, verify=verify)

    for identity, role in {"superadmin":"superadmin", "admin":"admin", "seller1":"seller", "seller2":"seller",
                           "buyer1":"buyer", "buyer2":"buyer", "support":"support", "common":"common"}.items():
        address = identity + "@demo.local"
        body, _, ok = check("AU-01", identity, "POST", "/auth/login", 200,
                            {"identifier": address, "password": credentials[address]},
                            lambda v: v.get("token") and v.get("user", {}).get("role") == role)
        if ok:
            tokens[identity], users[identity] = body["token"], body["user"]["id"]
    check("AU-02", "anonimo", "POST", "/auth/login", 401,
          {"identifier": "common@demo.local", "password": secrets.token_hex(30)})
    rest("AU-03", "anonimo", "/auth/me", expected=401)
    if "buyer1" in tokens:
        header, payload, signature = tokens["buyer1"].split(".")
        corrupted = ("a" if signature[0] != "a" else "b") + signature[1:]
        check("AU-03", "anonimo", "GET", "/auth/me", 401, token=f"{header}.{payload}.{corrupted}")
    rest("AU-04", "anonimo", "/products?limit=1", lambda v: bool(v["data"]))
    if {"buyer1", "seller1", "seller2", "admin", "superadmin", "support", "common", "buyer2"} - tokens.keys():
        return 1

    check("AU-05", "common", "PATCH", f"/users/{users['common']}", 403, {"role": "admin"})
    check("AU-05", "buyer1", "PATCH", f"/users/{users['buyer1']}", 403, {"role": "admin"})
    rest("AU-07", "support", "/logs/sql?limit=1")
    check("AU-07", "support", "PATCH", f"/users/{users['buyer1']}", 403, {"status": False})
    for actor in ("admin", "superadmin"):
        rest("AU-08", actor, "/users?limit=1")
    rest("SQL-03", "admin", "/users?role=buyer&limit=1", lambda v: len(v["data"]) == 1 and v["data"][0]["role"] == "buyer")
    check("SQL-04", "buyer1", "PATCH", "/auth/me", 200, {"given_names": "Identidad académica"})
    rest("SQL-04", "buyer1", "/auth/me", lambda v: v["user"]["given_names"] == "Identidad académica")
    check("SQL-04", "buyer1", "PATCH", "/auth/me", 422, {"role": "superadmin"})
    rest("SQL-07", "anonimo", "/products?limit=1", lambda v: len(v["data"]) == 1)
    test_identity = {"email": f"academic-{run}@demo.local", "nickname": f"u3-academic-{run}",
                     "password": "Aa1!" + secrets.token_hex(24)}
    user, _, ok = check("SQL-01", "admin", "POST", "/users", 201, {**test_identity, "role": "buyer"},
                        lambda v: bool(v.get("id")))
    check("SQL-02", "anonimo", "POST", "/auth/register", 409, test_identity)
    if ok:
        uid = user["id"]
        rest("SQL-01", "admin", f"/users/{uid}", lambda v: v["id"] == uid)
        check("SQL-05", "admin", "DELETE", f"/users/{uid}", 200)
        rest("SQL-05", "admin", f"/users/{uid}", lambda v: v["status"] is False)

    address_path = f"/users/{users['buyer1']}/nosql-addresses"
    address = {"street": "Calle de prueba académica", "exterior_number": "1", "neighborhood": "Centro",
               "city": "Xicotepec", "state": "Puebla", "postal_code": "73080", "country": "MX"}
    item, address_rid, ok = check("NS-01", "buyer1", "POST", address_path, 201, address,
                                  lambda v: v.get("source") == "api")
    if ok:
        path = f"{address_path}/{item['_id']}"
        rest("NS-02", "buyer1", path, lambda v: v["_id"] == item["_id"])
        rest("NS-02", "buyer2", path, expected=403)
        check("NS-03", "buyer1", "PATCH", path, 200, {"exterior_number": "2"})
        rest("NS-03", "buyer1", path, lambda v: v["exterior_number"] == "2")
        rest("INT-01", "buyer1", f"/users/{users['buyer1']}/profile",
             lambda v: any(a["_id"] == item["_id"] for a in v["nosql"]["addresses"]["data"]))
        check("NS-04", "buyer1", "DELETE", path, 200)
        rest("NS-04", "buyer1", path, lambda v: v["status"] is False)
    check("INT-04", "admin", "POST", "/users/2147483647/nosql-addresses", 404, address)

    gql = args.graphql.rstrip("/")
    check("GQL-01", "anonimo", "POST", "/graphql", 200,
          {"query": "{ reviewsPaginated(page:1,limit:1){page total items{id}} }"},
          lambda v: "errors" not in v and v["data"]["reviewsPaginated"]["page"] == 1, base=gql)
    mutation = {"query": 'mutation { createAddress(input:{street:"Prueba U3", exteriorNumber:"1", neighborhood:"Centro",city:"Xicotepec",state:"Puebla",postalCode:"73080"}) { id address_id } }'}
    written, _, ok = check("GQL-02", "buyer1", "POST", "/graphql", 200, mutation,
                            lambda v: bool(v.get("data", {}).get("createAddress")), base=gql)
    check("GQL-02", "anonimo", "POST", "/graphql", 200, mutation,
          lambda v: any(e.get("extensions", {}).get("code") == "UNAUTHENTICATED" for e in v.get("errors", [])),
          base=gql)
    if ok:
        rest("GQL-02", "buyer1", address_path,
             lambda v: any(a["address_id"] == written["data"]["createAddress"]["address_id"] for a in v["data"]))

    product_body = {"sku": "U3-QA-" + run, "name": "Producto académico " + run,
                    "current_price": 21, "current_stock": 12, "category_ids": [1]}
    product, _, ok = check("SQL-06", "seller1", "POST", "/products", 201, product_body,
                           lambda v: bool(v.get("id")))
    check("SQL-09", "seller1", "POST", "/products", 422, {**product_body, "current_price": -1})
    check("SQL-09", "seller1", "POST", "/products", 422, {**product_body, "category_ids": [2147483647]})
    if ok:
        path = f"/products/{product['id']}"
        rest("SQL-06", "anonimo", path, lambda v: v["sku"] == product_body["sku"])
        check("AU-06", "seller2", "PATCH", path, 404, {"current_price": 22})
        check("SQL-08", "seller1", "PATCH", path, 200, {"current_price": 23, "current_stock": 15})
        rest("SQL-08", "anonimo", path, lambda v: float(v["current_price"]) == 23)
        doc, _, reviewed = check("NS-05", "buyer1", "POST", path + "/reviews", 201, {"rating": 5, "comment": "Prueba académica"})
        if reviewed:
            review = path + "/reviews/" + doc["_id"]
            rest("NS-06", "anonimo", path + "/reviews", lambda v: any(d["_id"] == doc["_id"] for d in v["data"]))
            rest("INT-02", "anonimo", path + "/detail", lambda v: v["reviews"]["summary"]["count"] == 1)
            check("NS-07", "buyer1", "PATCH", review, 200, {"rating": 4})
            rest("NS-07", "anonimo", review, lambda v: v["rating"] == 4)
            check("NS-08", "buyer1", "DELETE", review, 200)
            rest("NS-08", "anonimo", review, expected=404)
        order_body = {"items": [{"product_id": product["id"], "quantity": 1}], "idempotency_key": "u3-academic-" + run}
        order, order_rid, ordered = check("INT-03", "buyer1", "POST", "/orders", 201, order_body,
                                         lambda v: v.get("hybrid", {}).get("pending") is False)
        if ordered:
            order_id = order["order"]["id"]
            order_path = f"/orders/{order_id}"
            rest("INT-03", "buyer1", order_path + "/detail", lambda v: bool(v["tracking"]["data"]) and v["order"]["id"] == order_id)
            check("INT-03", "buyer1", "POST", "/orders", 200, order_body,
                  lambda v: v["order"]["id"] == order_id)
            rest("NS-10", "buyer1", order_path + "/tracking", lambda v: bool(v["data"]))
            rest("NS-10", "buyer2", order_path + "/tracking", expected=403)
            check("NS-09", "seller1", "POST", order_path + "/tracking", 409,
                  {"carrier": "Prueba U3", "tracking_number": "QA-" + run})
            tracking, _, _ = rest("NS-11", "buyer1", order_path + "/tracking", lambda v: bool(v["data"]))
            if tracking.get("data"):
                tracking_path = order_path + "/tracking/" + tracking["data"][0]["_id"]
                check("NS-11", "seller1", "PATCH", tracking_path, 200, {"status": "preparing"})
                rest("NS-11", "buyer1", tracking_path,
                     lambda v: v["status"] == "preparing" and
                     [e["sequence_no"] for e in v["events"]] == [1, 2])
                check("NS-12", "buyer2", "DELETE", tracking_path, 403)
            if order_rid:
                time.sleep(1)
                rest("LOG-05", "superadmin", f"/logs/requests/{order_rid}",
                     lambda v: v["summary"]["sql"] > 0 and v["summary"]["nosql"] > 0)
        if args.fault_rest:
            fault_order, fault_rid, pending = check(
                "INT-05", "buyer1", "POST", "/orders", 202,
                {**order_body, "idempotency_key": "u3-fault-" + run},
                lambda v: v["hybrid"]["pending"] is True,
                base=args.fault_rest.rstrip("/") + "/api/v1",
            )
            if pending:
                fault_id = fault_order["order"]["id"]
                rest("INT-05", "buyer1", f"/orders/{fault_id}/detail",
                     lambda v: v["order"]["id"] == fault_id and v["tracking"]["data"] == [])
                operations, _, ok = rest("INT-05", "superadmin",
                                          f"/hybrid/operations?status=PENDING&request_id={fault_rid}",
                                          lambda v: len(v["data"]) == 1 and v["data"][0]["status"] == "PENDING")
                if ok:
                    operation_id = operations["data"][0]["id"]
                    route = f"/hybrid/operations/{operation_id}/reconcile"
                    check("INT-05", "superadmin", "POST", route, 200,
                          verify=lambda v: v["status"] == "SYNCED" and bool(v["document_id"]))
                    check("INT-05", "superadmin", "POST", route, 200,
                          verify=lambda v: v["status"] == "SYNCED" and v["already"] is True)
                    rest("INT-05", "buyer1", f"/orders/{fault_id}/tracking", lambda v: len(v["data"]) == 1)
                    rest("LOG-06", "superadmin", f"/logs/requests/{fault_rid}",
                         lambda v: any(e["outcome"] == "PENDING" and e.get("http_status") == 202 for e in v["events"]))
            manual_order, _, manual_pending = check(
                "NS-09", "buyer1", "POST", "/orders", 202,
                {**order_body, "idempotency_key": "u3-manual-" + run},
                base=args.fault_rest.rstrip("/") + "/api/v1",
            )
            if manual_pending:
                manual_id = manual_order["order"]["id"]
                check("NS-09", "seller1", "POST", f"/orders/{manual_id}/tracking", 201,
                      {"carrier": "Prueba U3", "tracking_number": "U3-QA-" + run},
                      lambda v: v["order_id"] == manual_id and v["status"] == "pending")
                check("NS-09", "superadmin", "POST", f"/orders/{manual_id}/tracking/retry", 200,
                      verify=lambda v: v["created"] is False)
        check("SQL-10", "seller1", "DELETE", path, 200)

    def completed(result):
        return result["job"]["status"] == "COMPLETED"
    check("SIM-01", "superadmin", "POST", "/simulation/users", 200, {"users": 1, "seed": 240537}, completed)
    check("SIM-01", "superadmin", "POST", "/simulation/products", 200, {"products": 1, "seed": 240537}, completed)
    check("SIM-02", "superadmin", "POST", "/simulation/orders", 200, {"orders": 1, "seed": 240537}, completed)
    for simulation in ("addresses", "reviews", "tracking"):
        check("SIM-03", "superadmin", "POST", "/simulation/" + simulation, 200, {simulation: 1, "seed": 240537}, completed)
    check("SIM-04", "superadmin", "POST", "/simulation/full", 200, {"users": 1, "products": 1, "dryRun": True, "seed": 240537}, lambda v: v["dryRun"] is True)
    check("SIM-04", "superadmin", "POST", "/simulation/full", 200,
          {"users": 1, "products": 1, "orders": 1, "addresses": 1, "reviews": 1, "tracking": 1, "seed": 240537}, completed)
    check("SIM-05", "buyer1", "POST", "/simulation/users", 403, {"users": 1, "dryRun": True})
    check("SIM-05", "superadmin", "POST", "/simulation/users", 422, {"users": -1})
    rest("LOG-01", "superadmin", "/logs/sql?limit=1")
    rest("LOG-02", "superadmin", "/logs/nosql?limit=1&operation=Create")
    if address_rid:
        rest("LOG-03", "superadmin", f"/logs/requests/{address_rid}", lambda v: v["summary"]["nosql"] > 0)
    rest("LOG-04", "support", "/logs/sql?limit=1&outcome=DENIED", lambda v: bool(v["data"]))
    rest("LOG-06", "buyer1", "/logs", expected=403)
    check("VAL-01", "anonimo", "POST", "/auth/login", 400, '{"identifier":')
    check("VAL-01", "anonimo", "POST", "/auth/register", 422, {**test_identity, "role": "admin"})
    rest("VAL-02", "anonimo", "/products/0", expected=422)
    rest("VAL-02", "anonimo", "/products/2147483647", expected=404)
    return int(any(not row["assertion_passed"] for rows in evidence.values() for row in rows))


if __name__ == "__main__":
    raise SystemExit(main())
