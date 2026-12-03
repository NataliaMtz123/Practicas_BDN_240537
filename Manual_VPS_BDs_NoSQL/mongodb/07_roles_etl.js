// Propuesta de roles técnicos. No crea cuentas ni cambia roles actuales.
const target = db.getSiblingDB("db_test");
const materialized = ["col_users_adress", "col_products_reviews", "col_shipment_tracking"];
const read = collection => ({ resource: { db: "db_test", collection }, actions: ["find"] });
const audit = { resource: { db: "db_test", collection: "col_logs" }, actions: ["insert"] };
const roles = {
  bdn_etl_writer: [
    { resource: { db: "db_test", collection: "" }, actions: ["listCollections"] },
    ...materialized.map(collection => ({ ...read(collection), actions: ["find", "insert", "update"] })),
    audit
  ],
  bdn_graphql_audit_insert: [audit],
  bdn_graphql_reader: [
    ...materialized.map(read),
    ...["tbd_products", "graphql_productos_prueba"].map(read),
    ...(process.env.BDN_CUTOVER_HISTORY === "1" ? ["user_addresses", "product_reviews", "sending_tracking",
      "bdn240537_active_addresses", "bdn240537_active_reviews", "bdn240537_review_summary",
      "bdn240537_shipment_summary", "bdn240537_tracking_by_order"].map(read) : [])
  ],
  bdn_mobile_reader: ["vw_public_reviews", "vw_shipments_in_transit"].map(read)
};
for (const [role, privileges] of Object.entries(roles)) {
  const current = target.getRole(role);
  if (!current) {
    target.createRole({ role, privileges, roles: [] });
  } else {
    const effective = target.runCommand({ rolesInfo: role, showPrivileges: true }).roles[0];
    const normalized = values => values.map(item =>
      item.resource.db + "/" + item.resource.collection + ":" + [...item.actions].sort().join(",")
    ).sort().join("|");
    assert.strictEqual(normalized(effective.privileges), normalized(privileges), "El rol existente difiere: " + role);
    assert.strictEqual(effective.roles.length, 0, "El rol existente hereda otros permisos: " + role);
  }
}
