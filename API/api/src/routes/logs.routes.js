"use strict";

const express = require("express");
const { asyncHandler } = require("../utils/errors");
const { authenticate } = require("../middlewares/auth");
const { authorize } = require("../middlewares/authorize");
const logsService = require("../services/logs.service");

const router = express.Router();

const auditors = [authenticate, authorize("superadmin", "admin", "support")];

router.get("/statistics", auditors, asyncHandler(async (req, res) => {
  res.json(await logsService.statistics(req.query, req.actor));
}));

router.get("/sql", auditors, asyncHandler(async (req, res) => {
  res.json(await logsService.sqlEvents({ ...req.query, actor: req.actor }));
}));

router.get("/nosql", auditors, asyncHandler(async (req, res) => {
  res.json(await logsService.mongoEvents({ ...req.query, actor: req.actor }));
}));

router.get("/requests/:requestId", auditors, asyncHandler(async (req, res) => {
  res.json(await logsService.byRequest(req.params.requestId, req.actor));
}));

router.get("/", auditors, asyncHandler(async (req, res) => {
  res.json(await logsService.combined({ ...req.query, actor: req.actor }));
}));

module.exports = router;
