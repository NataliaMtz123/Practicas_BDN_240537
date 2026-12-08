// ============================================================================
// Unidad 3 · Evolución controlada de validadores MongoDB
// ----------------------------------------------------------------------------
// NO elimina colecciones ni documentos. Usa collMod para ampliar los JSON
// Schema de la Unidad 2 y permitir las escrituras de la API híbrida.
// Ejecutar con mongosh en la copia db_test_u3, después de verificar el respaldo.
//
//   mongosh "$MONGO_URI" --file API/mongodb/01_migrate_validators.js
// ============================================================================
const target = db.getSiblingDB(process.env.MONGO_DB || "db_test_u3");
const id = { bsonType: "int", minimum: 1 };
const nullableId = { bsonType: ["int", "null"] };
const text = { bsonType: "string", minLength: 1 };
const date = { bsonType: "date" };
const flag = { bsonType: "bool" };
const shipmentStatus = { enum: ["pending", "preparing", "in_transit", "delivered", "canceled", "returned"] };
const source = { enum: ["etl", "api", "graphql", "simulation", "isolated_test"] };
const business = {
  _id: text, demo: flag, creation_date: date, last_update: date,
  etl_hash: { bsonType: "string", pattern: "^[a-f0-9]{64}$" },
  source
};

const schemas = {
  col_users_adress: {
    ...business,
    user_id: id,
    address_id: text,
    street: text,
    exterior_number: text,
    interior_number: { bsonType: ["string", "null"] },
    neighborhood: text,
    city: text,
    state: text,
    postal_code: { bsonType: "string", pattern: "^[0-9]{5}$" },
    country: { enum: ["MX"] },
    status: flag
  },
  col_products_reviews: {
    ...business,
    review_id: text,
    user_id: id,
    product_id: id,
    product_sku: text,
    // La Unidad 2 no guardaba el vendedor; ahora se conserva para auditoría y
    // para que la vista vw_seller_reviews sea verificable.
    seller_user_id: nullableId,
    rating: { bsonType: "int", minimum: 1, maximum: 5 },
    comment: { bsonType: "string", maxLength: 1000 },
    // Se admite true para compras verificadas (la Unidad 2 solo permitía false).
    verified_purchase: flag,
    revision: { bsonType: "int", minimum: 1 },
    status: flag
  },
  col_shipment_tracking: {
    ...business,
    shipment_id: text,
    // order_id es el identificador canónico de tb_orders. seller_order_id se
    // conserva para los documentos históricos de la Unidad 2.
    order_id: id,
    seller_order_id: id,
    seller_user_id: nullableId,
    tracking_number: text,
    carrier: text,
    package_no: { bsonType: "int", minimum: 1 },
    simulation_only: flag,
    order_status: {
      enum: ["Pending", "Accepted", "Preparing", "Sent", "Delivered", "Canceled", "Returned"]
    },
    status: shipmentStatus,
    estimated_delivery: { bsonType: ["date", "null"] },
    events: {
      bsonType: "array",
      items: {
        bsonType: "object",
        required: ["sequence_no", "occurred_at", "status"],
        additionalProperties: false,
        properties: {
          sequence_no: id,
          occurred_at: date,
          status: shipmentStatus,
          description: { bsonType: "string", maxLength: 300 }
        }
      }
    }
  },
  col_logs: {
    _id: text,
    timestamp: date,
    source: { enum: ["etl", "api", "graphql", "simulation", "isolated_test"] },
    operation: { enum: ["Create", "Read", "Update", "Delete"] },
    authenticated_user: text,
    role: text,
    source_ip: { bsonType: ["string", "null"] },
    collection: text,
    document_id: { bsonType: ["string", "null"] },
    description: text,
    operation_status: { enum: ["pending", "success", "denied", "error"] },
    previous_data: { bsonType: ["object", "null"] },
    new_data: { bsonType: ["object", "null"] },
    request_id: { bsonType: ["string", "null"] },
    job_id: { bsonType: ["string", "null"] },
    actor_id: nullableId,
    actor_role: { bsonType: ["string", "null"] },
    engine: { bsonType: ["string", "null"] },
    resource: { bsonType: ["string", "null"] },
    record_id: { bsonType: ["string", "null"] },
    method: { bsonType: ["string", "null"] },
    endpoint: { bsonType: ["string", "null"] },
    outcome: { bsonType: ["string", "null"] },
    http_status: { bsonType: ["int", "null"] },
    duration_ms: { bsonType: ["int", "long", "double", "null"] }
  }
};

// Campos obligatorios por colección. Los documentos históricos de la Unidad 2
// cumplen esta lista; los campos nuevos quedan opcionales para no invalidarlos.
const requiredByCollection = {
  col_users_adress: [
    "_id", "demo", "creation_date", "last_update", "user_id", "address_id", "street",
    "exterior_number", "neighborhood", "city", "state", "postal_code", "country", "status"
  ],
  col_products_reviews: [
    "_id", "demo", "creation_date", "last_update", "review_id", "user_id", "product_id",
    "product_sku", "rating", "comment", "verified_purchase", "status"
  ],
  col_shipment_tracking: [
    "_id", "demo", "creation_date", "last_update", "shipment_id",
    "seller_user_id", "tracking_number", "carrier", "order_status", "status", "events"
  ],
  col_logs: [
    "_id", "timestamp", "source", "operation", "authenticated_user", "role",
    "collection", "description", "operation_status"
  ]
};

const before = {};
for (const name of Object.keys(schemas)) {
  const info = target.getCollectionInfos({ name, type: "collection" })[0];
  if (!info) {
    throw new Error(`Falta la colección ${name}. Restaure el respaldo de la Unidad 2 antes de migrar.`);
  }
  before[name] = {
    validator: info.options.validator || null,
    validationLevel: info.options.validationLevel || "strict",
    validationAction: info.options.validationAction || "error"
  };
}

for (const [name, properties] of Object.entries(schemas)) {
  const required = requiredByCollection[name];
  const validator = {
    $jsonSchema: {
      bsonType: "object",
      required,
      additionalProperties: false,
      properties
    }
  };
  if (name === "col_shipment_tracking") {
    validator.$jsonSchema.anyOf = [
      {
        required: ["order_id", "source"],
        properties: { source: { enum: ["api", "graphql", "simulation", "isolated_test"] } }
      },
      {
        required: ["seller_order_id"],
        properties: { source: { enum: ["etl"] } }
      }
    ];
  }
  target.runCommand({
    collMod: name,
    validator,
    validationLevel: "strict",
    validationAction: "error"
  });
  print(`[migración] validador actualizado: ${name}`);
}

print("[migración] Validadores de la Unidad 3 aplicados sin borrar documentos.");
print("[migración] Respaldo lógico de opciones previas:");
printjson(before);
