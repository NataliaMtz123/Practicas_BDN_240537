"use strict";

const { fail } = require("./errors");

const ELEVATED = new Set(["superadmin", "admin"]);
const MODERATION = new Set(["superadmin", "admin", "support"]);
const REVIEW_AUTHORS = new Set(["buyer", "common"]);
const TRACKING_CREATORS = new Set(["superadmin", "admin", "seller"]);

function isElevated(actor) {
  return Boolean(actor && ELEVATED.has(actor.role));
}

function isModerator(actor) {
  return Boolean(actor && MODERATION.has(actor.role));
}

function assertAuthenticated(actor) {
  if (!actor || actor.role === "not_registered") throw fail.unauthenticated();
  return actor;
}

function assertModerator(actor) {
  assertAuthenticated(actor);
  if (!isModerator(actor)) throw fail.forbidden("Requiere rol administrativo o de soporte");
  return actor;
}

/** El propio usuario o un moderador pueden leer el domicilio. */
function assertAddressReader(actor, userId) {
  assertAuthenticated(actor);
  if (Number(actor.id) === Number(userId)) return actor;
  if (isModerator(actor)) return actor;
  throw fail.forbidden("El token no autoriza consultar los domicilios de otro usuario");
}

/** Solo el propio usuario o un administrador pueden modificar; support es lectura. */
function assertAddressWriter(actor, userId) {
  assertAuthenticated(actor);
  if (Number(actor.id) === Number(userId)) return actor;
  if (isElevated(actor)) return actor;
  throw fail.forbidden("El token no autoriza modificar los domicilios de otro usuario");
}

function assertReviewAuthor(actor) {
  assertAuthenticated(actor);
  if (!REVIEW_AUTHORS.has(actor.role)) {
    throw fail.forbidden("Solo los roles buyer y common publican reseñas");
  }
  return actor;
}

function assertReviewModeratorOrOwner(actor, ownerId) {
  assertAuthenticated(actor);
  if (Number(actor.id) === Number(ownerId)) return { owner: true, moderator: isModerator(actor) };
  if (isModerator(actor)) return { owner: false, moderator: true };
  throw fail.forbidden("Solo el autor o un moderador puede operar esta reseña");
}

function assertTrackingCreator(actor) {
  assertAuthenticated(actor);
  if (!TRACKING_CREATORS.has(actor.role)) {
    throw fail.forbidden("El rol no puede crear seguimientos");
  }
  return actor;
}

/** Un vendedor solo opera los envíos de pedidos que le pertenecen. */
function assertTrackingReader(actor) {
  assertAuthenticated(actor);
  if (isModerator(actor)) return actor;
  if (actor.role === "seller") return actor;
  throw fail.forbidden("Solo el vendedor titular o un moderador consultan seguimientos");
}

function assertSellerOwnsOrder(actor, sellerId) {
  if (isElevated(actor)) return actor;
  if (actor.role !== "seller" || Number(actor.id) !== Number(sellerId)) {
    throw fail.forbidden("La orden pertenece a otro vendedor");
  }
  return actor;
}

module.exports = {
  ELEVATED,
  MODERATION,
  REVIEW_AUTHORS,
  TRACKING_CREATORS,
  isElevated,
  isModerator,
  assertAuthenticated,
  assertModerator,
  assertAddressReader,
  assertAddressWriter,
  assertReviewAuthor,
  assertReviewModeratorOrOwner,
  assertTrackingCreator,
  assertTrackingReader,
  assertSellerOwnsOrder
};
