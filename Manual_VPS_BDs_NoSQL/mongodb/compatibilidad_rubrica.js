// Aplicar únicamente tras autorización. Las tres vistas son de solo lectura.
const target = db.getSiblingDB("db_test");
const aliases = {
  col_users_adress: "user_addresses",
  col_products_reviews: "product_reviews",
  col_shipment_tracking: "sending_tracking"
};

for (const [name, source] of Object.entries(aliases)) {
  const [existing] = target.getCollectionInfos({ name });
  if (target.getCollectionInfos({ name: source, type: "collection" }).length !== 1) {
    throw new Error("Falta la colección de origen " + source);
  }
  if (existing && (existing.type !== "view" || existing.options.viewOn !== source ||
    EJSON.stringify(existing.options.pipeline) !== "[]")) {
    throw new Error("El nombre ya está ocupado por otra definición: " + name);
  }
}

for (const [name, source] of Object.entries(aliases)) {
  if (target.getCollectionInfos({ name }).length === 0) {
    const result = target.createView(name, source, []);
    if (!result.ok) throw new Error("No se pudo crear la vista " + name);
  }
  const aliasCount = target.getCollection(name).countDocuments();
  if (aliasCount !== target.getCollection(source).countDocuments()) {
    throw new Error("Conteo diferente para " + name);
  }
  print(name + " | " + source + " | " + aliasCount);
}
