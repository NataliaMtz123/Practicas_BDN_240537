// ============================================================================
// Unidad 3 · Índices adicionales (idempotentes)
// Conserva los índices de la Unidad 2 y agrega los necesarios para el modelo
// híbrido y la auditoría correlacionada.
// ============================================================================
const target = db.getSiblingDB(process.env.MONGO_DB || "db_test_u3");

const required = ["col_users_adress", "col_products_reviews", "col_shipment_tracking", "col_logs"];
for (const name of required) {
  if (!target.getCollectionInfos({ name, type: "collection" }).length) {
    throw new Error(`Falta la colección ${name}`);
  }
}

const indexes = {
  col_users_adress: [
    [{ address_id: 1 }, { unique: true, name: "uq_address_id" }],
    [{ user_id: 1, status: 1 }, { name: "ix_user_status" }],
    [{ user_id: 1, creation_date: -1 }, { name: "ix_user_created" }]
  ],
  col_products_reviews: [
    [{ review_id: 1 }, { unique: true, name: "uq_review_id" }],
    [{ product_id: 1, status: 1 }, { name: "ix_product_status" }],
    [{ user_id: 1, product_id: 1 }, { name: "ix_user_product" }],
    [{ seller_user_id: 1, status: 1 }, { name: "ix_seller_status" }],
    [{ product_id: 1, rating: -1 }, { name: "ix_product_rating" }]
  ],
  col_shipment_tracking: [
    [{ shipment_id: 1 }, { unique: true, name: "uq_shipment_id" }],
    [{ tracking_number: 1 }, { unique: true, name: "uq_tracking_number" }],
    [{ order_id: 1 }, { name: "ix_order_id" }],
    [{ seller_order_id: 1 }, { name: "ix_seller_order_id" }],
    [{ seller_user_id: 1, status: 1 }, { name: "ix_seller_status" }],
    [{ status: 1 }, { name: "ix_status" }],
    [{ order_id: 1, package_no: 1 }, { name: "ix_order_package" }]
  ],
  col_logs: [
    [{ operation_status: 1, timestamp: -1 }, { name: "ix_outcome_ts" }],
    [{ request_id: 1 }, { name: "ix_request_id" }],
    [{ collection: 1, timestamp: -1 }, { name: "ix_collection_ts" }],
    [{ actor_role: 1, timestamp: -1 }, { name: "ix_role_ts" }]
  ]
};

for (const [name, definitions] of Object.entries(indexes)) {
  const existing = target[name].getIndexes();
  for (const [keys, options] of definitions) {
    const equivalent = existing.some((index) =>
      EJSON.stringify(index.key) === EJSON.stringify(keys) &&
      Boolean(index.unique) === Boolean(options.unique) &&
      !index.sparse && !index.partialFilterExpression && !index.collation &&
      index.expireAfterSeconds == null && !index.hidden
    );
    if (equivalent) continue;
    target[name].createIndex(keys, options);
  }
  print(`[índices] ${name}: ${definitions.length} definiciones verificadas`);
}
print("[índices] Índices de la Unidad 3 aplicados.");
