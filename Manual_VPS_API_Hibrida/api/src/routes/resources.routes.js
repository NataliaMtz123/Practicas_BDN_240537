"use strict";

const express = require("express");
const { asyncHandler, errors } = require("../utils/errors");
const { optionalAuth, authenticate } = require("../middlewares/auth");
const { validateBody, validateParams } = require("../middlewares/validate");
const { auditContext } = require("../audit/context");
const resourcesService = require("../services/resources.service");
const { userPaymentMethodSchema, userPaymentMethodParams, userPaymentMethodUpdateSchema } = require("../validators");

const router = express.Router();

/**
 * Catálogos y tablas puente expuestos como recursos de negocio.
 * El catálogo de recursos y sus columnas están en config/resources.js.
 */
router.get("/:resource", optionalAuth, asyncHandler(async (req, res) => {
  const { resource } = req.params;
  if (!Object.prototype.hasOwnProperty.call(require("../config/resources").resources, resource)) {
    throw errors.notFound("Recurso no encontrado");
  }
  res.json(await resourcesService.list(resource, req.query, req.actor));
}));

router.get("/users/:userId/payment-methods", authenticate, asyncHandler(async (req, res) => {
  res.json(await resourcesService.userPaymentMethods(Number(req.params.userId), req.actor, req.query));
}));

router.post("/users/:userId/payment-methods", authenticate, validateBody(userPaymentMethodSchema), asyncHandler(async (req, res) => {
  res.status(201).json(await resourcesService.addUserPaymentMethod(Number(req.params.userId), req.body, req.actor, auditContext(req)));
}));

router.patch("/users/:userId/payment-methods/:id", authenticate, validateParams(userPaymentMethodParams), validateBody(userPaymentMethodUpdateSchema), asyncHandler(async (req, res) => {
  res.json(await resourcesService.updateUserPaymentMethod(Number(req.params.userId), Number(req.params.id), req.body, req.actor, auditContext(req)));
}));

router.delete("/users/:userId/payment-methods/:id", authenticate, validateParams(userPaymentMethodParams), asyncHandler(async (req, res) => {
  res.json(await resourcesService.removeUserPaymentMethod(Number(req.params.userId), Number(req.params.id), req.actor, auditContext(req)));
}));

module.exports = router;
