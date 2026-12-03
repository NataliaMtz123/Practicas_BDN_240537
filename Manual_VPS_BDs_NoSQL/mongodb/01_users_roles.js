// Ejecutar con una cuenta administradora autenticada en MongoDB.
// Las siete identidades comerciales se autorizan en GraphQL mediante grants
// Bearer con hash y vencimiento; no son roles nativos de MongoDB.
const target = db.getSiblingDB("db_test");
const dataCollections = ["col_users_adress", "col_products_reviews", "col_shipment_tracking"];
const expectedRoles = {
  mongoexpress_evaluator_readonly: [
    ...[
      "col_users_adress", "col_products_reviews", "col_shipment_tracking", "col_logs",
      "vw_logs_denied", "vw_public_reviews", "vw_seller_reviews",
      "vw_shipments_in_transit", "vw_user_addresses"
    ].map(collection => ({
      resource: { db: "db_test", collection },
      actions: collection.startsWith("col_") ? ["find", "collStats", "listIndexes"] : ["find"]
    })),
    {
      resource: { db: "db_test", collection: "system.views" },
      actions: ["find"]
    },
    {
      resource: { db: "db_test", collection: "" },
      actions: ["listCollections", "dbStats"]
    }
  ],
  bdn_graphql_mutator: [
    ...dataCollections.map(collection => ({
      resource: { db: "db_test", collection },
      actions: ["find", "insert", "update", "remove"]
    }))
  ],
  bdn_graphql_audit_insert: [{
    resource: { db: "db_test", collection: "col_logs" },
    actions: ["insert"]
  }],
  // Mongo Express requiere listar el catálogo. Este permiso solo se concede
  // al rol técnico del evaluador; no habilita lecturas de datos de negocio.
  rol_lectura_system_views: [
    {
      resource: { db: "db_test", collection: "system.views" },
      actions: ["find", "collStats", "listIndexes"]
    },
    {
      resource: { db: "db_test", collection: "" },
      actions: ["listCollections", "dbStats"]
    }
  ]
};
const limitedReadRole = "rol_consulta";
const limitedReadPrivileges = ["vw_public_reviews", "vw_shipments_in_transit"].map(collection => ({
  resource: { db: "db_test", collection }, actions: ["find", "collStats", "listIndexes"]
}));

function normalized(privileges) {
  return privileges.map(item =>
    item.resource.db + "/" + item.resource.collection + ":" + [...item.actions].sort().join(",")
  ).sort().join("|");
}

for (const [role, privileges] of Object.entries(expectedRoles)) {
  const current = target.runCommand({ rolesInfo: { role, db: "db_test" }, showPrivileges: true });
  if (!current.roles?.length) {
    target.createRole({ role, privileges, roles: [] });
  } else {
    const existing = current.roles[0];
    if (role === "rol_lectura_system_views") {
      target.updateRole(role, { privileges, roles: [] });
    } else {
      assert.strictEqual(normalized(existing.privileges), normalized(privileges),
        "El rol técnico existente difiere: " + role);
      assert.strictEqual(existing.roles.length, 0, "El rol no debe heredar permisos: " + role);
    }
  }
}

const evaluationUserName = "mongoexpress_evaluator_ro";
const evaluationUser = target.getUser(evaluationUserName);
if (!evaluationUser) {
  const uri = process.env.MONGO_EXPRESS_EVALUATOR_URI;
  assert(uri, "MONGO_EXPRESS_EVALUATOR_URI debe obtenerse del .env privado");
  const password = decodeURIComponent(new URL(uri).password);
  assert(password.length >= 32, "La contraseña de evaluación debe ser aleatoria y privada");
  target.createUser({
    user: evaluationUserName,
    pwd: password,
    roles: [{ role: "mongoexpress_evaluator_readonly", db: "db_test" }],
    mechanisms: ["SCRAM-SHA-256"]
  });
} else {
  const actualRoles = evaluationUser.roles.map(item => `${item.db}:${item.role}`).sort();
  assert.strictEqual(actualRoles.join(","), "db_test:mongoexpress_evaluator_readonly",
    "La cuenta de evaluación existente tiene asignaciones distintas; no se modificará automáticamente");
}

const limitedInfo = target.runCommand({
  rolesInfo: { role: limitedReadRole, db: "db_test" }, showPrivileges: true
});
if (!limitedInfo.roles?.length) {
  target.createRole({ role: limitedReadRole, privileges: limitedReadPrivileges, roles: [] });
} else {
  target.updateRole(limitedReadRole, { privileges: limitedReadPrivileges, roles: [] });
}

for (const [username, roles] of Object.entries({
  usuario_consulta: [limitedReadRole],
  evaluador_lectura: [limitedReadRole, "rol_lectura_system_views"]
})) {
  const account = target.getUser(username);
  if (account) target.updateUser(username, { roles: roles.map(role => ({ role, db: "db_test" })) });
}

const username = "bdn_graphql_mutator";
const existingUser = target.getUser(username);
if (!existingUser) {
  const password = process.env.GRAPHQL_MUTATOR_PASSWORD;
  assert(password && password.length >= 32,
    "GRAPHQL_MUTATOR_PASSWORD debe suministrarse desde un archivo privado");
  target.createUser({ user: username, pwd: password, roles: ["bdn_graphql_mutator"] });
} else {
  const actualRoles = existingUser.roles.map(item => `${item.db}:${item.role}`).sort();
  assert.strictEqual(actualRoles.join(","), "db_test:bdn_graphql_mutator",
    "La cuenta técnica ya existe con otra asignación; no se cambiará automáticamente");
}

printjson({
  database: "db_test",
  technicalRoles: Object.keys(expectedRoles),
  evaluationUser: evaluationUserName,
  mutationUser: username,
  limitedAccounts: ["usuario_consulta", "evaluador_lectura"],
  limitedReadCollections: ["vw_public_reviews", "vw_shipments_in_transit"],
  limitedViewActions: ["find", "collStats", "listIndexes"],
  evaluatorCatalogPermission: "listCollections and dbStats on db_test; no business-document read",
  logPermissions: "insert-only",
  businessCollections: dataCollections
});
