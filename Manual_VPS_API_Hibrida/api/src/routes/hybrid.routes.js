"use strict";

const express = require("express");
const { asyncHandler } = require("../utils/errors");
const { authenticate } = require("../middlewares/auth");
const { validateParams } = require("../middlewares/validate");
const { auditContext } = require("../audit/context");
const hybridService = require("../services/hybrid.service");
const { idParam, uuidParam } = require("../validators");

const router = express.Router();

router.get("/users/:id/profile", authenticate, validateParams(idParam), asyncHandler(async (req, res) => {
  res.json(await hybridService.profile(Number(req.params.id), req.actor));
}));

router.get("/operations", authenticate, asyncHandler(async (req, res) => {
  res.json(await hybridService.listOperations(req.query, req.actor));
}));

router.post("/operations/:id/reconcile", authenticate, validateParams(uuidParam), asyncHandler(async (req, res) => {
  res.json(await hybridService.reconcile(req.params.id, req.actor, auditContext(req)));
}));

router.get("/consistency", authenticate, asyncHandler(async (req, res) => {
  res.json(await hybridService.consistency(req.actor));
}));

module.exports = router;
