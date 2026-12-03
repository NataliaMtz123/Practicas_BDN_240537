const target = db.getSiblingDB("db_test");
const views = {
  vw_logs_denied: ["col_logs", [
    { $match: { operation_status: "denied" } },
    { $project: { timestamp: 1, operation: 1, source: 1, role: 1, collection: 1 } }
  ]],
  vw_public_reviews: ["col_products_reviews", [
    { $match: { status: true } }, { $project: { product_id: 1, rating: 1, creation_date: 1 } }
  ]],
  vw_seller_reviews: ["col_products_reviews", [
    // El modelo actual no dispone de una relación producto-vendedor verificable.
    { $match: { status: true, seller_user_id: { $type: "int" } } },
    { $group: { _id: { seller_user_id: "$seller_user_id", product_id: "$product_id" },
      total_reviews: { $sum: 1 }, average_rating: { $avg: "$rating" } } }
  ]],
  vw_shipments_in_transit: ["col_shipment_tracking", [
    { $match: { status: "in_transit" } },
    { $project: { shipment_id: 1, status: 1, carrier: 1, estimated_delivery: 1 } }
  ]],
  vw_user_addresses: ["col_users_adress", [
    { $match: { status: true } },
    { $project: { _id: 0, country: 1, status: 1 } }
  ]]
};

for (const [name, [source, pipeline]] of Object.entries(views)) {
  if (source === "col_logs" && process.env.BDN_DEFER_AUDIT === "1") continue;
  const current = target.getCollectionInfos({ name })[0];
  if (!current) {
    target.createView(name, source, pipeline);
  } else if (current.type !== "view" || current.options.viewOn !== source ||
    EJSON.stringify(current.options.pipeline) !== EJSON.stringify(pipeline)) {
    throw new Error("La vista ya existe con otra definición: " + name);
  }
}
