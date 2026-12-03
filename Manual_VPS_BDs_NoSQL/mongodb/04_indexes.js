const target = db.getSiblingDB("db_test");
const indexes = {
  col_users_adress: [
    [{ address_id: 1 }, { unique: true }], [{ user_id: 1, status: 1 }, {}]
  ],
  col_products_reviews: [
    [{ review_id: 1 }, { unique: true }], [{ product_id: 1, status: 1 }, {}],
    [{ user_id: 1, product_id: 1 }, {}]
  ],
  col_shipment_tracking: [
    [{ shipment_id: 1 }, { unique: true }], [{ tracking_number: 1 }, { unique: true }],
    [{ seller_order_id: 1 }, {}], [{ seller_user_id: 1, status: 1 }, {}], [{ status: 1 }, {}]
  ],
  col_logs: [[{ operation_status: 1, timestamp: -1 }, {}]]
};
for (const [name, definitions] of Object.entries(indexes)) {
  if (name === "col_logs" && process.env.BDN_DEFER_AUDIT === "1") continue;
  if (!target.getCollectionInfos({ name, type: "collection" }).length) {
    throw new Error("Falta colección nativa: " + name);
  }
  for (const [keys, options] of definitions) target[name].createIndex(keys, options);
}
