"use strict";

const { errors } = require("../utils/errors");

function authorize(...roles) {
  const allowed = new Set(roles.flat());
  return (req, res, next) => {
    if (!req.actor) return next(errors.unauthorized());
    if (!allowed.has(req.actor.role)) return next(errors.forbidden());
    return next();
  };
}

function requireRole(...roles) {
  return authorize(...roles);
}

function isSelf(req, userId) {
  return req.actor && Number(req.actor.id) === Number(userId);
}

function assertSelfOrRole(req, userId, roles = []) {
  if (isSelf(req, userId)) return;
  if (!req.actor || !roles.includes(req.actor.role)) throw errors.forbidden();
}

module.exports = { authorize, requireRole, isSelf, assertSelfOrRole };
