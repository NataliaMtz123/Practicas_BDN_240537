"use strict";

const express = require("express");
const { asyncHandler } = require("../utils/errors");
const { authenticate } = require("../middlewares/auth");
const { authorize } = require("../middlewares/authorize");
const { validateBody, validateParams } = require("../middlewares/validate");
const simulationService = require("../services/simulation.service");
const { uuidParam, simulationSchema } = require("../validators");

const router = express.Router();

const guard = [authenticate, authorize("superadmin")];

function simulate(type) {
  return [guard, validateBody(simulationSchema), asyncHandler(async (req, res) => {
    const result = await simulationService.run(type, req.body, req.actor, {
      requestId: req.requestId,
      ip: req.clientIp
    });
    res.status(result.status === 202 ? 202 : 200).json(result);
  })];
}

router.post("/users", ...simulate("users"));
router.post("/products", ...simulate("products"));
router.post("/orders", ...simulate("orders"));
router.post("/addresses", ...simulate("addresses"));
router.post("/reviews", ...simulate("reviews"));
router.post("/shipment-tracking", ...simulate("tracking"));
router.post("/tracking", ...simulate("tracking"));
router.post("/full", ...simulate("full"));

router.get("/jobs", guard, asyncHandler(async (req, res) => {
  res.json(await simulationService.listJobs(req.query, req.actor));
}));

router.get("/jobs/:id", guard, validateParams(uuidParam), asyncHandler(async (req, res) => {
  res.json(await simulationService.getJob(req.params.id, req.actor));
}));

router.get("/statistics", guard, asyncHandler(async (req, res) => {
  res.json(await simulationService.statistics(req.actor));
}));

module.exports = router;
