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
const target = db.getSiblingDB(process.env.MONGO_DB || "db_test");

const accounts = [
  { user: "u3_api", env: "U3_API_MONGO_PASSWORD", roles: [{ role: "readWrite", db: target.getName() }] },
  { user: "u3_graphql", env: "U3_GRAPHQL_MONGO_PASSWORD", roles: [{ role: "readWrite", db: target.getName() }] },
  { user: "u3_auditor", env: "U3_AUDITOR_MONGO_PASSWORD", roles: [{ role: "read", db: target.getName() }] }
];

const missing = accounts.filter((account) => !process.env[account.env]);
if (missing.length) {
  throw new Error(`Faltan variables de entorno: ${missing.map((account) => account.env).join(", ")}`);
}

for (const account of accounts) {
  const existing = target.getUser(account.user);
  if (existing) {
    print(`[roles] ${account.user} ya existe; no se modifica`);
    continue;
  }
  target.createUser({
    user: account.user,
    pwd: process.env[account.env],
    roles: account.roles
  });
  print(`[roles] ${account.user} creado con roles ${JSON.stringify(account.roles)}`);
}
print("[roles] Usuarios MongoDB de la Unidad 3 listos.");
