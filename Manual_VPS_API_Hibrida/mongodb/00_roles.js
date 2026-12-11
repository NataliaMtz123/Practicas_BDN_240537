// ============================================================================
// Unidad 3 · Usuarios MongoDB de mínimo privilegio
// Requiere definir las contraseñas en el entorno antes de ejecutar:
//
//   $env:U3_API_MONGO_PASSWORD="..."
//   $env:U3_GRAPHQL_MONGO_PASSWORD="..."
//   $env:U3_AUDITOR_MONGO_PASSWORD="..."
//   mongosh "$MONGO_URI" --file API/mongodb/00_roles.js
//
// No imprime contraseñas. Si el usuario ya existe, no lo modifica.
// ============================================================================
const target = db.getSiblingDB(process.env.MONGO_DB || "db_test_u3");
const dbName = target.getName();

const dataCollections = ["col_users_adress", "col_products_reviews", "col_shipment_tracking"];
const views = ["vw_shipments_in_transit", "vw_logs_denied", "vw_public_reviews", "vw_user_addresses", "vw_seller_reviews"];
const privilege = (collection, actions) => ({ resource: { db: dbName, collection }, actions });
const business = dataCollections.map((name) => privilege(name, ["find", "insert", "update", "remove"]));
const readViews = views.map((name) => privilege(name, ["find"]));

const accounts = [
  { user: "u3_api", env: "U3_API_MONGO_PASSWORD", privileges: [...business, ...readViews, privilege("col_logs", ["find", "insert"])] },
  { user: "u3_graphql", env: "U3_GRAPHQL_MONGO_PASSWORD", privileges: [...business, ...readViews, privilege("col_logs", ["insert"])] },
  { user: "u3_auditor", env: "U3_AUDITOR_MONGO_PASSWORD", privileges: [privilege("col_logs", ["find"]), privilege("vw_logs_denied", ["find"])] }
];

const missing = accounts.filter((account) => !process.env[account.env]);
if (missing.length) {
  throw new Error(`Faltan variables de entorno: ${missing.map((account) => account.env).join(", ")}`);
}

for (const account of accounts) {
  const role = `${account.user}_application`;
  const roles = [{ role, db: dbName }];
  const permissions = { privileges: account.privileges, roles: [] };
  if (target.getRole(role)) target.updateRole(role, permissions);
  else target.createRole({ role, ...permissions });
  const existing = target.getUser(account.user);
  if (existing) {
    target.updateUser(account.user, { roles });
    continue;
  }
  target.createUser({
    user: account.user,
    pwd: process.env[account.env],
    roles
  });
  print(`[roles] ${account.user} creado con rol ${role}`);
}
print("[roles] Usuarios MongoDB de la Unidad 3 listos.");
