const target = db.getSiblingDB("db_test");
const id = { bsonType: "int", minimum: 1 };
const text = { bsonType: "string", minLength: 1 };
const date = { bsonType: "date" };
const flag = { bsonType: "bool" };
const shipmentStatus = { enum: ["pending", "preparing", "in_transit", "delivered", "canceled", "returned"] };
const business = {
  _id: text, demo: flag, creation_date: date, last_update: date,
  etl_hash: { bsonType: "string", pattern: "^[a-f0-9]{64}$" }
};
const schemas = {
  col_users_adress: {
    ...business, user_id: id, address_id: text, street: text, exterior_number: text,
    interior_number: { bsonType: ["string", "null"] }, neighborhood: text,
    city: text, state: text, postal_code: { bsonType: "string", pattern: "^[0-9]{5}$" },
    country: { enum: ["MX"] }, status: flag
  },
  col_products_reviews: {
    ...business, review_id: text, user_id: id, product_id: id, product_sku: text,
    rating: { bsonType: "int", minimum: 1, maximum: 5 },
    comment: { bsonType: "string", maxLength: 1000 }, verified_purchase: { enum: [false] }, status: flag
  },
  col_shipment_tracking: {
    ...business, shipment_id: text, seller_order_id: id,
    seller_user_id: id, tracking_number: text, carrier: text,
    // Opcionales para identificar paquetes simulados sin alterar documentos previos.
    package_no: { bsonType: "int", minimum: 1 },
    simulation_only: flag,
    order_status: { enum: ["Pending", "Accepted", "Preparing", "Sent", "Delivered", "Canceled", "Returned"] },
    status: shipmentStatus, estimated_delivery: { bsonType: ["date", "null"] },
    events: {
      bsonType: "array", items: {
        bsonType: "object", required: ["sequence_no", "occurred_at", "status"],
        additionalProperties: false,
        properties: { sequence_no: id, occurred_at: date, status: shipmentStatus }
      }
    }
  },
  col_logs: {
    _id: text, timestamp: date,
    source: { enum: ["etl", "graphql", "isolated_test"] },
    operation: { enum: ["Create", "Read", "Update", "Delete"] },
    authenticated_user: text, role: text, source_ip: { bsonType: ["string", "null"] },
    collection: text, document_id: { bsonType: ["string", "null"] },
    description: text, operation_status: { enum: ["pending", "success", "denied", "error"] },
    previous_data: { bsonType: ["object", "null"] },
    new_data: { bsonType: ["object", "null"] }
  }
};

for (const [name, properties] of Object.entries(schemas)) {
  if (name === "col_logs" && process.env.BDN_DEFER_AUDIT === "1") continue;
  const required = Object.keys(properties).filter(key =>
    !["etl_hash", "source_ip", "previous_data", "new_data", "package_no", "simulation_only"].includes(key));
  const validator = { $jsonSchema: { bsonType: "object", required, additionalProperties: false, properties } };
  const current = target.getCollectionInfos({ name })[0];
  if (current) {
    const oldSchema = current.options.validator?.$jsonSchema;
    const same = (left, right) => EJSON.stringify(left) === EJSON.stringify(right);
    let compatibleExtension = false;
    if (name === "col_shipment_tracking" && oldSchema &&
        (current.options.validationLevel || "strict") === "strict" &&
        (current.options.validationAction || "error") === "error") {
      const oldProperties = oldSchema.properties || {};
      const newProperties = validator.$jsonSchema.properties;
      const added = Object.keys(newProperties).filter(key => !(key in oldProperties));
      compatibleExtension = added.length > 0 && added.every(key => ["package_no", "simulation_only"].includes(key)) &&
        same(oldSchema.required, validator.$jsonSchema.required) &&
        oldSchema.additionalProperties === false && validator.$jsonSchema.additionalProperties === false &&
        Object.keys(oldProperties).every(key => same(oldProperties[key], newProperties[key]));
    }
    if (current.type !== "collection" ||
      (!same(current.options.validator, validator) && !compatibleExtension) ||
      (current.options.validationLevel || "strict") !== "strict" ||
      (current.options.validationAction || "error") !== "error") {
      throw new Error("La colección ya existe con otra definición: " + name);
    }
    if (compatibleExtension && !same(current.options.validator, validator)) {
      target.runCommand({ collMod: name, validator, validationLevel: "strict", validationAction: "error" });
    }
  } else {
    target.createCollection(name, { validator, validationLevel: "strict", validationAction: "error" });
  }
}
