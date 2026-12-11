"use strict";

const express = require("express");
const { asyncHandler } = require("../utils/errors");
const { authenticate } = require("../middlewares/auth");
const { validateBody } = require("../middlewares/validate");
const { auditContext } = require("../audit/context");
const cartsService = require("../services/carts.service");
const { cartItemSchema, cartItemUpdateSchema, cartCheckoutSchema } = require("../validators");

const router = express.Router();

router.get("/:userId", authenticate, asyncHandler(async (req, res) => {
  res.json(await cartsService.get(Number(req.params.userId), req.actor));
}));

router.post("/:userId/items", authenticate, validateBody(cartItemSchema), asyncHandler(async (req, res) => {
  res.status(201).json(await cartsService.addItem(Number(req.params.userId), req.body, req.actor, auditContext(req)));
}));

router.patch("/:userId/items/:productId", authenticate, validateBody(cartItemUpdateSchema), asyncHandler(async (req, res) => {
  res.json(await cartsService.updateItem(Number(req.params.userId), Number(req.params.productId), req.body.quantity, req.actor, auditContext(req)));
}));

router.delete("/:userId/items/:productId", authenticate, asyncHandler(async (req, res) => {
  res.json(await cartsService.removeItem(Number(req.params.userId), Number(req.params.productId), req.actor, auditContext(req)));
}));

router.post("/:userId/checkout", authenticate, validateBody(cartCheckoutSchema), asyncHandler(async (req, res) => {
  const result = await cartsService.checkout(Number(req.params.userId), req.body, req.actor, auditContext(req));
  const statusCode = result.replayed ? 200 : result.hybrid?.pending ? 202 : 201;
  res.status(statusCode).json(result);
}));

module.exports = router;
