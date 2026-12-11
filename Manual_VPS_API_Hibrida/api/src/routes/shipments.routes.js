"use strict";

const express = require("express");
const { asyncHandler } = require("../utils/errors");
const { authenticate } = require("../middlewares/auth");
const { validateBody, validateParams } = require("../middlewares/validate");
const { auditContext } = require("../audit/context");
const shipmentsService = require("../services/shipments.service");
const { idParam, shipmentUpdateSchema } = require("../validators");

const router = express.Router();

router.get("/", authenticate, asyncHandler(async (req, res) => {
  res.json(await shipmentsService.list(req.query, req.actor));
}));

router.get("/:id", authenticate, validateParams(idParam), asyncHandler(async (req, res) => {
  res.json(await shipmentsService.getById(Number(req.params.id), req.actor));
}));

router.patch("/:id", authenticate, validateParams(idParam), validateBody(shipmentUpdateSchema), asyncHandler(async (req, res) => {
  res.json(await shipmentsService.update(Number(req.params.id), req.body, req.actor, auditContext(req)));
}));

module.exports = router;
