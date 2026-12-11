"use strict";

const express = require("express");
const { asyncHandler } = require("../utils/errors");
const { authenticate } = require("../middlewares/auth");
const { auditContext } = require("../audit/context");
const resourcesService = require("../services/resources.service");

const router = express.Router();

router.get("/", authenticate, asyncHandler(async (req, res) => {
  res.json(await resourcesService.list("wishlist", req.query, req.actor));
}));

router.post("/:productId", authenticate, asyncHandler(async (req, res) => {
  res.status(201).json(await resourcesService.addWishlist(Number(req.params.productId), req.actor, auditContext(req)));
}));

router.delete("/:productId", authenticate, asyncHandler(async (req, res) => {
  res.json(await resourcesService.removeWishlist(Number(req.params.productId), req.actor, auditContext(req)));
}));

module.exports = router;
