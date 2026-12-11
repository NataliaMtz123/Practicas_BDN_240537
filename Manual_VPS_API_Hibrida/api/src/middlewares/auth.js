"use strict";

const jwt = require("jsonwebtoken");
const config = require("../config/env");
const { query } = require("../db/postgres");
const { errors } = require("../utils/errors");

function extractToken(req) {
  const header = req.headers.authorization || "";
  const match = /^Bearer\s+(.+)$/i.exec(header);
  return match ? match[1] : null;
}

async function resolveActor(token) {
  let payload;
  try {
    payload = jwt.verify(token, config.jwt.secret, {
      issuer: config.jwt.issuer,
      audience: config.jwt.audience,
      algorithms: ["HS256"]
    });
  } catch (error) {
    if (error.name === "TokenExpiredError") throw errors.unauthorized("El JWT expiró");
    throw errors.unauthorized("JWT inválido");
  }

  const userId = Number(payload.sub);
  if (!Number.isInteger(userId) || userId < 1) throw errors.unauthorized("JWT sin sub válido");

  const rows = await query(
    `SELECT id, email, nickname, role, status, token_version
       FROM tb_users
      WHERE id = :id`,
    { id: userId }
  );
  if (!rows.length) throw errors.unauthorized("La identidad del JWT ya no existe");
  const user = rows[0];
  if (!user.status) throw errors.forbidden("La cuenta está inactiva");
  if (Number(payload.token_version ?? -1) !== Number(user.token_version)) {
    throw errors.unauthorized("El JWT fue invalidado por un cambio de credenciales o rol");
  }
  if (!["superadmin", "admin", "seller", "buyer", "support", "common"].includes(user.role)) {
    throw errors.unauthorized("Rol no autorizado");
  }

  return {
    id: Number(user.id),
    email: user.email,
    nickname: user.nickname,
    role: user.role,
    tokenVersion: Number(user.token_version),
    subject: payload.sub
  };
}

function authenticate(req, res, next) {
  const token = extractToken(req);
  if (!token) return next(errors.unauthorized("Falta el encabezado Authorization Bearer"));
  resolveActor(token)
    .then((actor) => {
      req.actor = actor;
      next();
    })
    .catch(next);
}

function optionalAuth(req, res, next) {
  const token = extractToken(req);
  if (!token) return next();
  resolveActor(token)
    .then((actor) => {
      req.actor = actor;
      next();
    })
    .catch(() => next());
}

module.exports = { authenticate, optionalAuth, resolveActor, extractToken };
