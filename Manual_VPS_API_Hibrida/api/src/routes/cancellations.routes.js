"use strict";

const express = require("express");
const { asyncHandler } = require("../utils/errors");
const { authenticate } = require("../middlewares/auth");
const { authorize } = require("../middlewares/authorize");
const { validateBody, validateParams } = require("../middlewares/validate");
const { auditContext } = require("../audit/context");
const paymentsService = require("../services/payments.service");
const { idParam, cancellationSchema, cancellationUpdateSchema } = require("../validators");

const router = express.Router();

router.get("/", authenticate, asyncHandler(async (req, res) => {
  res.json(await paymentsService.listCancellations(req.query, req.actor));
}));

router.post("/", authenticate, validateBody(cancellationSchema), asyncHandler(async (req, res) => {
  res.status(201).json(await paymentsService.createCancellation(req.body, req.actor, auditContext(req)));
}));

router.patch("/:id/status", authenticate, authorize("admin", "superadmin", "support"), validateParams(idParam), validateBody(cancellationUpdateSchema), asyncHandler(async (req, res) => {
  res.json(await paymentsService.updateCancellationStatus(Number(req.params.id), req.body, req.actor, auditContext(req)));
}));

module.exports = router;
