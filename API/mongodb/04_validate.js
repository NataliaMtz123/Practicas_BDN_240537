// ============================================================================
// Unidad 3 · Validación de la capa MongoDB
// Comprueba colecciones, validadores, índices y vistas sin modificar datos.
//
//   mongosh "$MONGO_URI" --file API/mongodb/04_validate.js
//
// Sale con código 1 si falta algún elemento obligatorio.
// ============================================================================
const target = db.getSiblingDB(process.env.MONGO_DB || "db_test");
const problems = [];
const report = { database: target.getName(), collections: {}, views: {}, indexes: {}, generated_at: new Date().toISOString() };

const requiredCollections = {
  col_users_adress: { validatorFields: ["user_id", "address_id", "street", "status"], required: ["user_id", "address_id", "street", "city", "postal_code", "country", "status"] },
  col_products_reviews: { validatorFields: ["user_id", "product_id", "rating", "verified_purchase", "seller_user_id", "status"], required: ["review_id", "user_id", "product_id", "product_sku", "rating", "comment", "verified_purchase", "status"] },
  col_shipment_tracking: { validatorFields: ["order_id", "seller_order_id", "events", "package_no", "simulation_only"], required: ["shipment_id", "tracking_number", "carrier", "order_status", "status", "events"] },
  col_logs: { validatorFields: ["request_id", "actor_id", "engine", "http_status"], required: ["timestamp", "source", "operation", "authenticated_user", "role", "collection", "description", "operation_status"] }
};

for (const [name, expectation] of Object.entries(requiredCollections)) {
  const info = target.getCollectionInfos({ name, type: "collection" })[0];
  if (!info) {
    problems.push(`Falta la colección ${name}`);
    continue;
  }
  const schema = info.options?.validator?.$jsonSchema;
  if (!schema) {
    problems.push(`${name} no tiene validador JSON Schema`);
  } else {
    for (const field of expectation.validatorFields) {
      if (!(field in (schema.properties || {}))) problems.push(`${name}: falta el campo ${field} en el validador`);
    }
    for (const field of expectation.required) {
      if (!(schema.required || []).includes(field)) problems.push(`${name}: ${field} no es obligatorio`);
    }
    if (schema.additionalProperties !== false) problems.push(`${name}: additionalProperties debe ser false`);
    report.collections[name] = {
      count: target[name].countDocuments({}),
      validationLevel: info.options.validationLevel || "strict",
      validationAction: info.options.validationAction || "error",
      fields: Object.keys(schema.properties || {}).length
    };
  }
}

const expectedViews = {
  vw_logs_denied: "col_logs",
  vw_public_reviews: "col_products_reviews",
  vw_seller_reviews: "col_products_reviews",
  vw_shipments_in_transit: "col_shipment_tracking",
  vw_user_addresses: "col_users_adress"
};
for (const [name, source] of Object.entries(expectedViews)) {
  const info = target.getCollectionInfos({ name })[0];
  if (!info || info.type !== "view") {
    problems.push(`Falta la vista ${name}`);
  } else if (info.options.viewOn !== source) {
    problems.push(`La vista ${name} apunta a ${info.options.viewOn}; se esperaba ${source}`);
  } else {
    report.views[name] = { viewOn: source, pipelineStages: (info.options.pipeline || []).length };
  }
}

const expectedIndexes = {
  col_users_adress: ["uq_address_id", "ix_user_status"],
  col_products_reviews: ["uq_review_id", "ix_product_status", "ix_seller_status"],
  col_shipment_tracking: ["uq_shipment_id", "ix_order_id", "ix_seller_order_id"],
  col_logs: ["ix_request_id", "ix_collection_ts"]
};
for (const [name, names] of Object.entries(expectedIndexes)) {
  if (!target.getCollectionInfos({ name, type: "collection" }).length) continue;
  const present = new Set(target[name].getIndexes().map((index) => index.name));
  report.indexes[name] = target[name].getIndexes().map((index) => index.name);
  for (const index of names) {
    if (!present.has(index)) problems.push(`${name}: falta el índice ${index}`);
  }
}

if (report.collections.col_logs) {
  report.logs_by_source = target.col_logs.aggregate([
    { $group: { _id: "$source", total: { $sum: 1 } } },
    { $sort: { _id: 1 } }
  ]).toArray();
}

report.status = problems.length ? "failed" : "ok";
report.problems = problems;
print(JSON.stringify(report, null, 2));
if (problems.length) quit(1);
