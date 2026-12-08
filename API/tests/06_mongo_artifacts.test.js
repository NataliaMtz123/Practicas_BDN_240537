"use strict";

const { assert, loadApi, readText, exists } = require("./helpers");

const BUSINESS_COLLECTIONS = ["col_users_adress", "col_products_reviews", "col_shipment_tracking"];
const ALL_COLLECTIONS = [...BUSINESS_COLLECTIONS, "col_logs"];
const VIEWS = ["vw_logs_denied", "vw_public_reviews", "vw_seller_reviews", "vw_shipments_in_transit", "vw_user_addresses"];

module.exports = {
  suite: "06 · Artefactos MongoDB y continuidad NoSQL",
  tests: {
    "los cinco scripts de gobierno MongoDB existen": () => {
      for (const file of ["00_roles.js", "01_migrate_validators.js", "02_indexes.js", "03_views.js", "04_validate.js"]) {
        assert.ok(exists("mongodb", file), `Falta mongodb/${file}`);
      }
    },

    "01 evoluciona validadores con collMod sin borrar documentos": () => {
      const text = readText("mongodb/01_migrate_validators.js");
      assert.match(text, /collMod/);
      assert.match(text, /validationLevel:\s*"strict"/);
      assert.match(text, /validationAction:\s*"error"/);
      assert.match(text, /additionalProperties:\s*false/);
      assert.match(text, /no borra documentos|sin borrar documentos/i);
      assert.ok(!/\bdrop\s*\(/.test(text), "No debe eliminar colecciones");
      assert.ok(!/deleteMany|deleteOne|remove\s*\(/.test(text), "No debe borrar documentos");
      assert.match(text, /Falta la colección/);
      for (const name of ALL_COLLECTIONS) assert.ok(text.includes(name), `Falta ${name}`);
    },

    "los validadores admiten los campos nuevos sin invalidar el histórico": () => {
      const text = readText("mongodb/01_migrate_validators.js");
      assert.match(text, /seller_user_id:\s*nullableId/);
      assert.match(text, /verified_purchase:\s*flag/);
      assert.match(text, /order_id:\s*id/);
      assert.match(text, /package_no/);
      assert.match(text, /simulation_only/);
      assert.match(text, /description:\s*\{\s*bsonType:\s*"string",\s*maxLength:\s*300\s*\}/);
      assert.match(text, /enum:\s*\["etl",\s*"api",\s*"graphql",\s*"simulation",\s*"isolated_test"\]/);
      assert.match(text, /request_id/);
      assert.match(text, /actor_role/);
      assert.match(text, /http_status/);
      assert.match(text, /status:\s*shipmentStatus/);
      assert.match(text, /order_status:/);
      assert.match(text, /"Pending",\s*"Accepted",\s*"Preparing",\s*"Sent",\s*"Delivered",\s*"Canceled",\s*"Returned"/);
    },

    "02 conserva índices de Unidad 2 y agrega los del modelo híbrido": () => {
      const text = readText("mongodb/02_indexes.js");
      for (const name of ALL_COLLECTIONS) assert.ok(text.includes(name), `Sin índices para ${name}`);
      for (const index of ["uq_address_id", "ix_user_status", "uq_review_id", "ix_product_status",
        "ix_seller_status", "uq_shipment_id", "uq_tracking_number", "ix_order_id",
        "ix_seller_order_id", "ix_request_id", "ix_collection_ts", "ix_role_ts"]) {
        assert.ok(text.includes(index), `Falta el índice ${index}`);
      }
      assert.match(text, /createIndex\(keys,\s*options\)/);
      assert.match(text, /Falta la colección/);
      assert.ok(!/dropIndex|dropIndexes/.test(text), "No debe eliminar índices existentes");
    },

    "03 conserva exactamente las cinco vistas de MongoDB": () => {
      const text = readText("mongodb/03_views.js");
      for (const view of VIEWS) assert.ok(text.includes(view), `Falta la vista ${view}`);
      assert.match(text, /createView/);
      assert.match(text, /No se elimina ninguna vista/);
      assert.match(text, /revise manualmente|Revisen manualmente|Revise manualmente/);
      assert.ok(!/drop\s*\(/.test(text), "No debe eliminar vistas");
      assert.equal((text.match(/^\s{2}vw_/gm) || []).length, 5);
    },

    "04 valida colecciones, validadores, vistas e índices": () => {
      const text = readText("mongodb/04_validate.js");
      assert.match(text, /requiredCollections/);
      assert.match(text, /validatorFields/);
      assert.match(text, /expectedViews/);
      assert.match(text, /expectedIndexes/);
      assert.match(text, /additionalProperties !== false/);
      assert.match(text, /problems\.length/);
      assert.match(text, /quit\(1\)/);
      assert.match(text, /status = problems\.length \? "failed" : "ok"/);
      for (const name of ALL_COLLECTIONS) assert.ok(text.includes(name), `No valida ${name}`);
      for (const view of VIEWS) assert.ok(text.includes(view), `No valida la vista ${view}`);
    },

    "00 crea cuentas MongoDB de mínimo privilegio sin imprimir contraseñas": () => {
      const text = readText("mongodb/00_roles.js");
      for (const user of ["u3_api", "u3_graphql", "u3_auditor"]) assert.ok(text.includes(user), user);
      assert.match(text, /privilege\("col_logs", \["find", "insert"\]\)/);
      assert.match(text, /privilege\("vw_logs_denied", \["find"\]\)/);
      assert.match(text, /U3_API_MONGO_PASSWORD/);
      assert.match(text, /U3_GRAPHQL_MONGO_PASSWORD/);
      assert.match(text, /U3_AUDITOR_MONGO_PASSWORD/);
      assert.match(text, /No imprime contraseñas/);
      assert.ok(!/print\([^)]*pwd/.test(text), "No debe imprimir la contraseña");
    },

    "los modelos Mongoose declaran las colecciones y reglas reales": () => {
      // Se cargan los esquemas sin abrir conexión.
      const models = loadApi("models/mongodb/index");
      assert.ok(models.Address && models.Review && models.Tracking && models.Log);
      assert.equal(models.Address.collection.name, "col_users_adress");
      assert.equal(models.Review.collection.name, "col_products_reviews");
      assert.equal(models.Tracking.collection.name, "col_shipment_tracking");
      assert.equal(models.Log.collection.name, "col_logs");
      assert.equal(models.Address.schema.path("country").enumValues.includes("MX"), true);
      assert.equal(models.Address.schema.path("postal_code").options.match.test("73000"), true);
      assert.equal(models.Address.schema.path("postal_code").options.match.test("7300"), false);
      assert.equal(models.Review.schema.path("rating").options.min, 1);
      assert.equal(models.Review.schema.path("rating").options.max, 5);
      assert.equal(models.Tracking.schema.path("status").enumValues.includes("in_transit"), true);
      assert.equal(models.Tracking.schema.path("order_status").enumValues.includes("Delivered"), true);
      assert.equal(models.Log.schema.path("outcome") !== undefined, true);
      assert.equal(models.Log.schema.options.strict, false);
    },

    "los modelos no almacenan contraseñas ni datos de tarjeta": () => {
      const text = readText("api/src/models/mongodb/index.js");
      for (const forbidden of ["password", "password_hash", "cvv", "card_number"]) {
        assert.ok(!text.toLowerCase().includes(forbidden), `El modelo contiene ${forbidden}`);
      }
    },

    "los servicios MongoDB auditan Create/Update/Delete con request_id": () => {
      for (const file of ["addresses", "reviews", "tracking"]) {
        const text = readText("api/src/services/mongo", `${file}.service.js`);
        assert.match(text, /recordMongoEvent/);
        assert.match(text, /requestId:\s*context\.requestId/);
        assert.match(text, /operation:\s*"Create"/);
        assert.match(text, /operation:\s*"Update"/);
        assert.match(text, /operation:\s*"Delete"/);
        assert.match(text, /before:/);
        assert.match(text, /after:/);
        assert.match(text, /last_update/);
      }
      const addresses = readText("api/src/services/mongo/addresses.service.js");
      assert.match(addresses, /col_users_adress/);
      assert.match(addresses, /assertSelfOrOperations|assertSelfOrElevated|assertOwnerOrRoles/);
      const reviews = readText("api/src/services/mongo/reviews.service.js");
      assert.match(reviews, /col_products_reviews/);
      assert.match(reviews, /assertReviewAuthor|author|owner|moderator/i);
      const tracking = readText("api/src/services/mongo/tracking.service.js");
      assert.match(tracking, /col_shipment_tracking/);
      assert.match(tracking, /sequence_no|events/);
      assert.match(tracking, /seller|provider|owner/i);
    },

    "las vistas de MongoDB se mantienen y no se recrean a ciegas": () => {
      const text = readText("mongodb/03_views.js");
      assert.match(text, /current\.type !== "view"/);
      assert.match(text, /EJSON\.stringify/);
      assert.match(text, /Las cinco vistas de la Unidad 2 están presentes/);
    },

    "INT-01/INT-02 la API híbrida consulta ambas fuentes": () => {
      const hybrid = readText("api/src/services/hybrid.service.js");
      assert.match(hybrid, /profile/);
      assert.match(hybrid, /productDetail/);
      assert.match(hybrid, /orderDetail/);
      assert.match(hybrid, /col_users_adress|addresses/);
      assert.match(hybrid, /col_products_reviews|reviews/);
      assert.match(hybrid, /col_shipment_tracking|tracking/);
      assert.match(hybrid, /invalid_references|orphan|huérfan/i);
      assert.match(hybrid, /tb_u3_hybrid_operations/);
    }
  }
};
