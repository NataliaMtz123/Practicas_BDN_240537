const source = db.getSiblingDB("db_test");
const collections = ["user_addresses", "product_reviews", "sending_tracking"];
const reference = /^(?:user|seller_user|product|order|address|source_address|shipping_address|postgres_address|shipment|postgres_shipment|order_item|buyer_order)_id$/i;

function collect(value, path = "", result = []) {
  for (const [key, child] of Object.entries(value)) {
    const field = path ? path + "." + key : key;
    if (reference.test(key)) {
      result.push({ field, key: key.toLowerCase(), value: child });
    } else if (Array.isArray(child) || (child && Object.getPrototypeOf(child) === Object.prototype)) {
      collect(child, field, result);
    }
  }
  return result;
}

const output = {};
for (const name of collections) {
  const collection = source.getCollection(name);
  const options = source.getCollectionInfos({ name })[0].options;
  output[name] = {
    validation: options.validator ? {
      documents: collection.countDocuments(),
      valid: collection.countDocuments(options.validator),
      level: options.validationLevel || "strict",
      action: options.validationAction || "error"
    } : null,
    documents: collection.find().sort({ _id: 1 }).map(doc => ({
      id: doc._id,
      kind: doc.kind,
      simulation: doc.simulation_only,
      references: collect(doc)
    })).toArray()
  };
}
print(EJSON.stringify(output, { relaxed: false }));
