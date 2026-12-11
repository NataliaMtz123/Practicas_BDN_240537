"use strict";

const express = require("express");
const { asyncHandler } = require("../utils/errors");
const { authenticate } = require("../middlewares/auth");
const { authorize } = require("../middlewares/authorize");
const { validateBody, validateParams } = require("../middlewares/validate");
const { auditContext } = require("../audit/context");
const paymentsService = require("../services/payments.service");
const { idParam, paymentSchema, paymentStatusSchema } = require("../validators");

const router = express.Router();

router.get("/", authenticate, asyncHandler(async (req, res) => {
  res.json(await paymentsService.listPayments(req.query, req.actor));
}));

router.post("/", authenticate, validateBody(paymentSchema), asyncHandler(async (req, res) => {
  res.status(201).json(await paymentsService.createPayment(req.body, req.actor, auditContext(req)));
}));

router.get("/:id", authenticate, validateParams(idParam), asyncHandler(async (req, res) => {
  res.json(await paymentsService.getPayment(Number(req.params.id), req.actor));
}));

router.get("/:id/transactions", authenticate, validateParams(idParam), asyncHandler(async (req, res) => {
  res.json(await paymentsService.listPaymentTransactions(Number(req.params.id), req.query, req.actor));
}));

router.patch("/:id/status", authenticate, authorize("admin", "superadmin", "support"), validateParams(idParam), validateBody(paymentStatusSchema), asyncHandler(async (req, res) => {
  res.json(await paymentsService.updatePaymentStatus(Number(req.params.id), req.body, req.actor, auditContext(req)));
}));

module.exports = router;
