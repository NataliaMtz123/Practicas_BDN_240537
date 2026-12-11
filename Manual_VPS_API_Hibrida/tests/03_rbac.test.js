"use strict";

const { assert, loadApi, loadGraphql, readText } = require("./helpers");

const access = loadApi("services/access");
const { authorize, requireRole, isSelf, assertSelfOrRole } = loadApi("middlewares/authorize");
const gql = loadGraphql("access");

const actors = {
  superadmin: { id: 1, role: "superadmin" },
  admin: { id: 2, role: "admin" },
  support: { id: 3, role: "support" },
  seller: { id: 10, role: "seller" },
  buyer: { id: 20, role: "buyer" },
  common: { id: 30, role: "common" },
  not_registered: { id: null, role: "not_registered" }
};

function run(middleware, req) {
  let nextCalled = false;
  let received = null;
  middleware(req, {}, (error) => { nextCalled = true; received = error || null; });
  assert.equal(nextCalled, true, "next() no fue llamado");
  return received;
}

function forbidden(fn, status = 403, code = status === 401 ? "UNAUTHORIZED" : "FORBIDDEN") {
  let error = null;
  try { fn(); } catch (caught) { error = caught; }
  assert.ok(error, "Se esperaba un error de autorización");
  assert.equal(error.status, status, error.message);
  assert.equal(error.code, code, error.message);
  return error;
}

module.exports = {
  suite: "03 · RBAC, propiedad y matriz de roles",
  tests: {
    "AU-08 superadmin y admin son elevados; support no escribe": () => {
      assert.equal(access.isElevated(actors.superadmin), true);
      assert.equal(access.isElevated(actors.admin), true);
      for (const role of ["seller", "buyer", "support", "common", "not_registered"]) {
        assert.equal(access.isElevated(actors[role]), false, role);
      }
      assert.equal(access.assertElevated(actors.superadmin), actors.superadmin);
      assert.equal(access.assertElevated(actors.admin), actors.admin);
      forbidden(() => access.assertElevated(actors.support));
      forbidden(() => access.assertElevated(actors.seller));
      assert.equal(access.isSuperadmin(actors.superadmin), true);
      forbidden(() => access.assertSuperadmin(actors.admin), 403, "FORBIDDEN");
      forbidden(() => access.assertSuperadmin(actors.support));
    },

    "AU-07 support puede consultar bitácoras pero no operar como administrador": () => {
      assert.equal(access.isOperations(actors.support), true);
      assert.equal(access.assertOperations(actors.support), actors.support);
      assert.equal(access.assertOperations(actors.admin), actors.admin);
      assert.equal(access.assertOperations(actors.superadmin), actors.superadmin);
      forbidden(() => access.assertOperations(actors.buyer));
      forbidden(() => access.assertElevated(actors.support));
      const source = readText("api/src/routes/logs.routes.js");
      assert.match(source, /authorize\("superadmin", "admin", "support"\)/);
      assert.ok(!source.includes('authorize("buyer"'), "buyer no debe leer bitácoras");
    },

    "AU-05/LOG-06 sin actor se responde 401 y un rol no listado recibe 403": () => {
      const missing = run(authorize("admin"), { actor: null });
      assert.equal(missing.status, 401);
      assert.equal(missing.code, "UNAUTHORIZED");
      const denied = run(authorize("superadmin", "admin"), { actor: actors.buyer });
      assert.equal(denied.status, 403);
      assert.equal(denied.code, "FORBIDDEN");
      assert.equal(run(authorize("superadmin", "admin"), { actor: actors.admin }), null);
      assert.equal(run(requireRole("seller", "admin"), { actor: actors.seller }), null);
    },

    "AU-06 un seller no opera productos de otro seller": () => {
      assert.equal(access.assertOwnerOrRoles(actors.seller, 10, ["admin", "superadmin"]), true);
      forbidden(() => access.assertOwnerOrRoles(actors.seller, 11, ["admin", "superadmin"]));
      assert.equal(access.assertOwnerOrRoles(actors.seller, 11, ["seller", "admin", "superadmin"]), true);
      assert.equal(access.assertOwnerOrRoles(actors.admin, 999, ["admin", "superadmin"]), true);
      const source = readText("api/src/routes/products.routes.js");
      assert.match(source, /authorize\("seller", "admin", "superadmin"\)/);
      const service = readText("api/src/services/products.service.js");
      assert.match(service, /provider|seller/i);
    },

    "SQL-04/NS-02 el propietario accede a sí mismo; otro comprador no": () => {
      assert.equal(isSelf({ actor: actors.buyer }, 20), true);
      assert.equal(isSelf({ actor: actors.buyer }, 21), false);
      assert.equal(assertSelfOrRole({ actor: actors.buyer }, 20, []), undefined);
      forbidden(() => assertSelfOrRole({ actor: actors.buyer }, 21, ["superadmin", "admin", "support"]));
      assert.equal(assertSelfOrRole({ actor: actors.support }, 21, ["superadmin", "admin", "support"]), undefined);
      assert.equal(access.assertSelfOrElevated(actors.buyer, 20), actors.buyer);
      assert.equal(access.assertSelfOrElevated(actors.admin, 20), actors.admin);
      forbidden(() => access.assertSelfOrElevated(actors.buyer, 21));
      assert.equal(access.assertSelfOrOperations(actors.support, 21), actors.support);
      forbidden(() => access.assertSelfOrOperations(actors.seller, 21));
      assert.equal(access.assertSelfOrOperations(actors.buyer, 20), actors.buyer);
    },

    "SIM-05 solo superadmin ejecuta simulación": () => {
      assert.equal(access.assertSuperadmin(actors.superadmin), actors.superadmin);
      for (const role of ["admin", "seller", "buyer", "support", "common"]) {
        forbidden(() => access.assertSuperadmin(actors[role]), 403, "FORBIDDEN");
      }
      const source = readText("api/src/routes/simulation.routes.js");
      assert.match(source, /authorize\("superadmin"\)/);
      assert.match(source, /uuidParam/);
    },

    "el rol not_registered nunca se considera autenticado": () => {
      forbidden(() => access.assertAuthenticated(actors.not_registered), 401, "UNAUTHORIZED");
      forbidden(() => access.assertAuthenticated(undefined), 401, "UNAUTHORIZED");
      assert.equal(access.assertAuthenticated(actors.common), actors.common);
    },

    "GQL-02 GraphQL: solo buyer/common publican reseñas": () => {
      assert.equal(gql.assertReviewAuthor(actors.buyer), actors.buyer);
      assert.equal(gql.assertReviewAuthor(actors.common), actors.common);
      for (const role of ["seller", "admin", "superadmin", "support"]) {
        let error = null;
        try { gql.assertReviewAuthor(actors[role]); } catch (caught) { error = caught; }
        assert.equal(error?.extensions?.code, "FORBIDDEN", role);
      }
    },

    "GQL-02 GraphQL: autor o moderador opera reseñas; soporte no altera contenido": () => {
      assert.deepEqual(gql.assertReviewModeratorOrOwner(actors.buyer, 20), { owner: true, moderator: false });
      assert.deepEqual(gql.assertReviewModeratorOrOwner(actors.admin, 20), { owner: false, moderator: true });
      assert.deepEqual(gql.assertReviewModeratorOrOwner(actors.support, 20), { owner: false, moderator: true });
      let error = null;
      try { gql.assertReviewModeratorOrOwner(actors.seller, 20); } catch (caught) { error = caught; }
      assert.equal(error?.extensions?.code, "FORBIDDEN");
      const source = readText("graphql/src/schema.js");
      assert.match(source, /El moderador no altera el contenido del autor/);
    },

    "GQL-01/NS-02 GraphQL: domicilios propios o moderación; escritura sin support": () => {
      assert.equal(gql.assertAddressReader(actors.buyer, 20), actors.buyer);
      assert.equal(gql.assertAddressReader(actors.support, 20), actors.support);
      let error = null;
      try { gql.assertAddressReader(actors.seller, 20); } catch (caught) { error = caught; }
      assert.equal(error?.extensions?.code, "FORBIDDEN");
      assert.equal(gql.assertAddressWriter(actors.buyer, 20), actors.buyer);
      assert.equal(gql.assertAddressWriter(actors.admin, 20), actors.admin);
      error = null;
      try { gql.assertAddressWriter(actors.support, 20); } catch (caught) { error = caught; }
      assert.equal(error?.extensions?.code, "FORBIDDEN");
    },

    "GQL-02/NS-09 GraphQL: crear seguimiento es de admin o seller; lectura de vendedor titular": () => {
      for (const role of ["superadmin", "admin", "seller"]) {
        assert.equal(gql.assertTrackingCreator(actors[role]), actors[role]);
      }
      for (const role of ["buyer", "support", "common"]) {
        let error = null;
        try { gql.assertTrackingCreator(actors[role]); } catch (caught) { error = caught; }
        assert.equal(error?.extensions?.code, "FORBIDDEN", role);
      }
      assert.equal(gql.assertTrackingReader(actors.seller), actors.seller);
      assert.equal(gql.assertTrackingReader(actors.admin), actors.admin);
      let error = null;
      try { gql.assertTrackingReader(actors.buyer); } catch (caught) { error = caught; }
      assert.equal(error?.extensions?.code, "FORBIDDEN");
      assert.equal(gql.assertSellerOwnsOrder(actors.seller, 10), actors.seller);
      assert.equal(gql.assertSellerOwnsOrder(actors.superadmin, 999), actors.superadmin);
      error = null;
      try { gql.assertSellerOwnsOrder(actors.seller, 11); } catch (caught) { error = caught; }
      assert.equal(error?.extensions?.code, "FORBIDDEN");
    },

    "la matriz de rutas administrativas es coherente con los servicios": () => {
      assert.match(readText("api/src/routes/users.routes.js"), /authorize\("superadmin", "admin"\)/);
      assert.match(readText("api/src/routes/categories.routes.js"), /authorize\("admin", "superadmin"\)/);
      assert.match(readText("api/src/routes/users.routes.js"), /authorize\("superadmin", "admin"\)/);
      assert.match(readText("api/src/services/users.service.js"), /assertElevated|assertSuperadmin|isElevated|assertMayManage/);
      assert.match(readText("api/src/services/orders.service.js"), /assert|isElevated|isOperations|owner/i);
    }
  }
};
