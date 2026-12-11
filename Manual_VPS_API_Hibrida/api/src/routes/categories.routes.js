"use strict";

const express = require("express");
const { asyncHandler } = require("../utils/errors");
const { optionalAuth, authenticate } = require("../middlewares/auth");
const { authorize } = require("../middlewares/authorize");
const { validateBody, validateParams } = require("../middlewares/validate");
const { auditContext } = require("../audit/context");
const categoriesService = require("../services/categories.service");
const { idParam, categoryCreateSchema, categoryUpdateSchema } = require("../validators");

const router = express.Router();

router.get("/", asyncHandler(async (req, res) => {
  res.json(await categoriesService.list(req.query));
}));

router.post("/", authenticate, authorize("admin", "superadmin"), validateBody(categoryCreateSchema), asyncHandler(async (req, res) => {
  res.status(201).json(await categoriesService.create(req.body, req.actor, auditContext(req)));
}));

router.get("/:id", validateParams(idParam), asyncHandler(async (req, res) => {
  res.json(await categoriesService.getById(Number(req.params.id)));
}));

router.patch("/:id", authenticate, authorize("admin", "superadmin"), validateParams(idParam), validateBody(categoryUpdateSchema), asyncHandler(async (req, res) => {
  res.json(await categoriesService.update(Number(req.params.id), req.body, req.actor, auditContext(req)));
}));

router.delete("/:id", authenticate, authorize("admin", "superadmin"), validateParams(idParam), asyncHandler(async (req, res) => {
  res.json(await categoriesService.remove(Number(req.params.id), req.actor, auditContext(req)));
}));

module.exports = router;
