// Inicialización de colecciones e índices de db_test.
// No crea usuarios, vistas ni validadores.

const dbTest = db.getSiblingDB("db_test");

const colecciones = [
  "user_addresses",
  "product_reviews",
  "sending_tracking"
];

for (const nombre of colecciones) {
  if (!dbTest.getCollectionNames().includes(nombre)) {
    dbTest.createCollection(nombre);
    print(`Colección creada: ${nombre}`);
  } else {
    print(`Colección existente: ${nombre}`);
  }
}

dbTest.user_addresses.createIndex({
  user_id: 1,
  kind: 1,
  deleted_at: 1
});

dbTest.product_reviews.createIndex(
  { user_id: 1, order_id: 1, product_id: 1 },
  { unique: true }
);

dbTest.product_reviews.createIndex({
  product_id: 1,
  deleted_at: 1
});

dbTest.sending_tracking.createIndex({
  seller_user_id: 1,
  shipment_status: 1
});

dbTest.sending_tracking.createIndex(
  { postgres_shipment_id: 1 },
  { unique: true }
);

dbTest.sending_tracking.createIndex({
  user_id: 1,
  order_id: 1
});

print("Índices creados. Las vistas y los validadores deben restaurarse desde el respaldo autorizado.");
