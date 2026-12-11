"use strict";

const express = require("express");
const { asyncHandler } = require("../utils/errors");
const { optionalAuth, authenticate } = require("../middlewares/auth");
const { authorize } = require("../middlewares/authorize");
const { validateBody, validateParams } = require("../middlewares/validate");
const { auditContext } = require("../audit/context");
const { idParam, paymentMethodTypeSchema, paymentMethodTypeUpdateSchema,
  paymentMethodCatalogSchema, paymentMethodCatalogUpdateSchema } = require("../validators");
const service = require("../services/catalogs.service");

function createCatalogRouter(key, createSchema, updateSchema) {
  const router = express.Router();
  router.get("/", optionalAuth, asyncHandler(async (req, res) => {
    res.json(await service.list(key, req.query));
  }));
  router.get("/:id", optionalAuth, validateParams(idParam), asyncHandler(async (req, res) => {
    res.json(await service.getById(key, Number(req.params.id)));
  }));
  router.post("/", authenticate, authorize("admin", "superadmin"), validateBody(createSchema), asyncHandler(async (req, res) => {
    res.status(201).json(await service.create(key, req.body, req.actor, auditContext(req)));
  }));
  router.patch("/:id", authenticate, authorize("admin", "superadmin"), validateParams(idParam), validateBody(updateSchema), asyncHandler(async (req, res) => {
    res.json(await service.update(key, Number(req.params.id), req.body, req.actor, auditContext(req)));
  }));
  router.delete("/:id", authenticate, authorize("admin", "superadmin"), validateParams(idParam), asyncHandler(async (req, res) => {
    res.json(await service.remove(key, Number(req.params.id), req.actor, auditContext(req)));
  }));
  return router;
}

module.exports = {
  paymentMethodTypes: createCatalogRouter("paymentMethodTypes", paymentMethodTypeSchema, paymentMethodTypeUpdateSchema),
  paymentMethods: createCatalogRouter("paymentMethods", paymentMethodCatalogSchema, paymentMethodCatalogUpdateSchema)
};
