// Ejecutar únicamente contra la instancia MongoDB de pruebas.
const source = db.getSiblingDB("db_test");
const test = db.getSiblingDB("db_etl_crud_test");
for (const name of ["col_products_reviews", "col_logs"]) {
  const metadata = source.getCollectionInfos({ name, type: "collection" })[0];
  assert(metadata, "No hay esquema ETL para " + name);
  if (!test.getCollectionInfos({ name }).length) {
    test.createCollection(name, {
      validator: metadata.options.validator, validationLevel: "strict", validationAction: "error"
    });
  }
}
const original = source.col_products_reviews.findOne();
assert(original, "La prueba requiere una reseña extraída de PostgreSQL");
const doc = { ...original, _id: "isolated:" + new ObjectId().toString() };
delete doc.etl_hash;
const auth = test.runCommand({ connectionStatus: 1 }).authInfo;
const actor = auth.authenticatedUsers[0].user;
const role = auth.authenticatedUserRoles.map(value => value.role).join(",");
function log(operation, operation_status, description, previous_data = null, new_data = null) {
  test.col_logs.insertOne({
    _id: new ObjectId().toString(), timestamp: new Date(), source: "isolated_test", operation,
    authenticated_user: actor, role, collection: "col_products_reviews", document_id: doc._id,
    operation_status, description, previous_data, new_data
  });
}
assert(test.col_products_reviews.insertOne(doc).acknowledged);
log("Create", "success", "Documento temporal insertado");
assert.strictEqual(test.col_products_reviews.findOne({ _id: doc._id }).rating, doc.rating);
log("Read", "success", "Documento temporal leído");
assert.strictEqual(test.col_products_reviews.updateOne({ _id: doc._id }, { $set: { rating: 4 } }).modifiedCount, 1);
log("Update", "success", "Calificación temporal cambiada", { rating: doc.rating }, { rating: 4 });
let rejection;
try {
  test.col_products_reviews.updateOne({ _id: doc._id }, { $set: { rating: 9 } });
} catch (error) {
  rejection = error.code;
}
assert.strictEqual(rejection, 121);
log("Update", "denied", "Validador rechazó calificación fuera de rango");
assert.strictEqual(test.col_products_reviews.deleteOne({ _id: doc._id }).deletedCount, 1);
log("Delete", "success", "Documento temporal eliminado");
assert.strictEqual(test.col_products_reviews.findOne({ _id: doc._id }), null);
printjson(test.col_logs.find({ document_id: doc._id }, { _id: 0, operation: 1, operation_status: 1 }).toArray());
