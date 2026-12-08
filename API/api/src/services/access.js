"use strict";

const { errors } = require("../utils/errors");

const ELEVATED = new Set(["superadmin", "admin"]);
const OPERATIONS = new Set(["superadmin", "admin", "support"]);

function isElevated(actor) {
  return Boolean(actor && ELEVATED.has(actor.role));
}

function isOperations(actor) {
  return Boolean(actor && OPERATIONS.has(actor.role));
}

function isSuperadmin(actor) {
  return Boolean(actor && actor.role === "superadmin");
}

function assertAuthenticated(actor) {
  // not_registered no es una identidad autenticada: nunca debe tener id ni
  // superar un guard, aunque llegue como objeto desde un token manipulado.
  const validId = actor && actor.id != null && Number(actor.id) > 0;
  if (!actor || !validId || actor.role === "not_registered") {
    throw errors.unauthorized();
  }
  return actor;
}

function assertElevated(actor) {
  assertAuthenticated(actor);
  if (!isElevated(actor)) throw errors.forbidden("Requiere rol administrativo");
  return actor;
}

function assertSuperadmin(actor) {
  assertAuthenticated(actor);
  if (!isSuperadmin(actor)) throw errors.forbidden("Requiere rol superadmin");
  return actor;
}

function assertOperations(actor) {
  assertAuthenticated(actor);
  if (!isOperations(actor)) throw errors.forbidden("Requiere rol administrativo o de soporte");
  return actor;
}

function assertSelfOrElevated(actor, userId) {
  assertAuthenticated(actor);
  if (Number(actor.id) === Number(userId)) return actor;
  if (!isElevated(actor)) throw errors.forbidden("Solo puede acceder a sus propios recursos");
  return actor;
}

function assertSelfOrOperations(actor, userId) {
  assertAuthenticated(actor);
  if (Number(actor.id) === Number(userId)) return actor;
  if (!isOperations(actor)) throw errors.forbidden("Solo puede acceder a sus propios recursos");
  return actor;
}

/**
 * El propietario siempre puede operar. Los roles elevados pueden operar sobre
 * cualquier registro. Support solo lectura salvo que se incluya explícitamente.
 */
function assertOwnerOrRoles(actor, ownerId, roles = []) {
  assertAuthenticated(actor);
  if (ownerId != null && Number(actor.id) === Number(ownerId)) return true;
  if (roles.includes(actor.role)) return true;
  throw errors.forbidden("No es propietario del recurso");
}

module.exports = {
  isElevated,
  isOperations,
  isSuperadmin,
  assertAuthenticated,
  assertElevated,
  assertSuperadmin,
  assertOperations,
  assertSelfOrElevated,
  assertSelfOrOperations,
  assertOwnerOrRoles,
  ELEVATED,
  OPERATIONS
};
