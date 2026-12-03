// La carga relacional/documental autoritativa es scripts/etl_postgresql_mongodb.py.
// Ejecutar este postflight después de `python scripts/etl_postgresql_mongodb.py --apply`.
// No inserta fixtures sin consultar PostgreSQL y no escribe eventos ficticios.
const target = db.getSiblingDB("db_test");
const expectedCounts = {
  col_users_adress: 10,
  col_products_reviews: 10,
  col_shipment_tracking: 10
};

for (const [name, expected] of Object.entries(expectedCounts)) {
  const info = target.getCollectionInfos({ name, type: "collection" })[0];
  assert(info?.options?.validator?.$jsonSchema,
    "Falta colección nativa con JSON Schema: " + name);
  const count = target.getCollection(name).countDocuments({});
  assert.strictEqual(count, expected, `${name}: se esperaban ${expected}, hay ${count}`);
}

assert.strictEqual(target.col_products_reviews.countDocuments({ verified_purchase: true }), 0,
  "No hay evidencia en las cuatro tablas para verificar compras");
assert.strictEqual(target.col_shipment_tracking.countDocuments({ seller_order_id: 10 }), 0,
  "La orden 10 cancelada no debe tener seguimiento");
assert.strictEqual(target.col_shipment_tracking.countDocuments({
  seller_order_id: 2, package_no: 2, simulation_only: true
}), 1, "Debe existir el segundo paquete simulado de la orden 2");

printjson({ database: "db_test", counts: expectedCounts, result: "valid" });
