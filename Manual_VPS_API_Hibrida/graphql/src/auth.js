"use strict";

const jwt = require("jsonwebtoken");
const config = require("./config");
const { fail } = require("./errors");

const BUSINESS_ROLES = new Set(["superadmin", "admin", "seller", "buyer", "support", "common"]);
const ANONYMOUS = Object.freeze({
  id: null,
  subject: "anonymous",
  role: "not_registered",
  email: null,
  tokenVersion: null,
  authenticated: false
});

/**
 * Verifica la firma y los claims del JWT emitido por la API REST.
 * No consulta PostgreSQL: eso ocurre en loadActor cuando hay conexión.
 */
function verifyToken(authorization) {
  const match = /^Bearer\s+(.+)$/i.exec(authorization || "");
  if (!match) return { claims: null, error: null };
  try {
    const claims = jwt.verify(match[1], config.jwt.secret, {
      issuer: config.jwt.issuer,
      audience: config.jwt.audience,
      algorithms: ["HS256"]
    });
    return { claims, error: null };
  } catch (error) {
    return {
      claims: null,
      error: error.name === "TokenExpiredError" ? "El JWT expiró" : "JWT inválido"
    };
  }
}

function claimsToActor(claims) {
  const id = Number(claims.sub);
  const role = String(claims.role || "");
  if (!Number.isInteger(id) || id < 1) return null;
  if (!BUSINESS_ROLES.has(role)) return null;
  return {
    id,
    subject: String(claims.sub),
    role,
    email: claims.email || null,
    tokenVersion: Number.isInteger(claims.token_version) ? claims.token_version : null,
    authenticated: true
  };
}

/**
 * Resuelve el actor de una operación GraphQL.
 *
 * - Sin token: actor anónimo (not_registered) en lecturas públicas; en
 *   escrituras o lecturas protegidas exige autenticación.
 * - Token inválido: UNAUTHENTICATED.
 * - Con token y PostgreSQL disponible: revalida rol, estado y token_version
 *   contra tb_users, de modo que una baja o cambio de rol invalida el JWT.
 * - Sin PostgreSQL: cualquier operación con identidad/privilegios (lectura
 *   protegida o escritura) falla cerrado con DATA_SOURCE_UNAVAILABLE; solo las
 *   consultas verdaderamente públicas sin actor pueden responder.
 */
async function loadActor(context, { write = false } = {}) {
  if (context.actor) return context.actor;
  if (context.authError) throw fail.unauthenticated(context.authError);
  if (!context.claims) {
    if (write) throw fail.unauthenticated();
    return ANONYMOUS;
  }

  const claimActor = claimsToActor(context.claims);
  if (!claimActor) throw fail.unauthenticated("El JWT no contiene sub/rol válidos");

  const pg = context.pg;
  if (!pg) {
    throw fail.unavailable("No se puede verificar identidad, estado ni privilegios sin PostgreSQL");
  }

  let rows;
  try {
    const result = await pg.query(
      "SELECT id, email, nickname, role, status, token_version FROM public.tb_users WHERE id = $1",
      [claimActor.id]
    );
    rows = result.rows;
  } catch (error) {
    throw fail.unavailable("No se pudo validar la identidad en PostgreSQL");
  }
  if (!rows.length) throw fail.unauthenticated("La identidad del JWT ya no existe");
  const user = rows[0];
  if (!user.status) throw fail.forbidden("La cuenta está inactiva");
  if (!BUSINESS_ROLES.has(user.role)) throw fail.unauthenticated("Rol no autorizado");
  if (user.role !== claimActor.role) throw fail.unauthenticated("El rol del JWT ya no coincide con la cuenta");
  if (claimActor.tokenVersion !== null && Number(user.token_version) !== claimActor.tokenVersion) {
    throw fail.unauthenticated("El JWT fue invalidado por un cambio de credenciales o rol");
  }
  context.actor = Object.freeze({
    ...claimActor,
    email: user.email,
    nickname: user.nickname,
    role: user.role
  });
  return context.actor;
}

function requireAuthenticated(actor) {
  if (!actor || actor.role === "not_registered") throw fail.unauthenticated();
  return actor;
}

module.exports = {
  BUSINESS_ROLES,
  ANONYMOUS,
  verifyToken,
  claimsToActor,
  loadActor,
  requireAuthenticated
};
