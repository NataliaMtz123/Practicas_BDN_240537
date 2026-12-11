"use strict";

const express = require("express");
const { asyncHandler } = require("../utils/errors");
const { authenticate } = require("../middlewares/auth");
const { validateBody, validateParams } = require("../middlewares/validate");
const { auditContext } = require("../audit/context");
const ordersService = require("../services/orders.service");
const paymentsService = require("../services/payments.service");
const shipmentsService = require("../services/shipments.service");
const trackingService = require("../services/mongo/tracking.service");
const hybridService = require("../services/hybrid.service");
const {
  idParam, orderCreateSchema, orderStatusSchema, shipmentCreateSchema, trackingCreateSchema, trackingUpdateSchema
} = require("../validators");

const router = express.Router();

router.get("/", authenticate, asyncHandler(async (req, res) => {
  res.json(await ordersService.list(req.query, req.actor));
}));

router.post("/", authenticate, validateBody(orderCreateSchema), asyncHandler(async (req, res) => {
  const result = await ordersService.create(req.body, req.actor, auditContext(req));
  const statusCode = result.replayed ? 200 : result.hybrid?.pending ? 202 : 201;
  res.status(statusCode).json(result);
}));

router.get("/:id", authenticate, validateParams(idParam), asyncHandler(async (req, res) => {
  res.json(await ordersService.getById(Number(req.params.id), req.actor));
}));

router.patch("/:id/status", authenticate, validateParams(idParam), validateBody(orderStatusSchema), asyncHandler(async (req, res) => {
  res.json(await ordersService.updateStatus(Number(req.params.id), req.body, req.actor, auditContext(req)));
}));

router.get("/:id/detail", authenticate, validateParams(idParam), asyncHandler(async (req, res) => {
  res.json(await hybridService.orderDetail(Number(req.params.id), req.actor));
}));

router.get("/:id/items", authenticate, validateParams(idParam), asyncHandler(async (req, res) => {
  const order = await ordersService.getById(Number(req.params.id), req.actor);
  res.json({ order_id: order.id, data: order.items });
}));

router.get("/:id/payments", authenticate, validateParams(idParam), asyncHandler(async (req, res) => {
  res.json(await paymentsService.listOrderPayments(Number(req.params.id), req.query, req.actor));
}));

// Envíos relacionales del pedido (tb_shipments)
router.get("/:id/shipments", authenticate, validateParams(idParam), asyncHandler(async (req, res) => {
  res.json({ data: await shipmentsService.orderShipments(Number(req.params.id), req.actor) });
}));

router.post("/:id/shipments", authenticate, validateParams(idParam), validateBody(shipmentCreateSchema), asyncHandler(async (req, res) => {
  const shipment = await shipmentsService.create(Number(req.params.id), req.body, req.actor, auditContext(req));
  res.status(201).json(shipment);
}));

// Seguimiento NoSQL del pedido (col_shipment_tracking)
router.get("/:id/tracking", authenticate, validateParams(idParam), asyncHandler(async (req, res) => {
  res.json(await trackingService.list(Number(req.params.id), req.query, req.actor));
}));

router.post("/:id/tracking", authenticate, validateParams(idParam), validateBody(trackingCreateSchema), asyncHandler(async (req, res) => {
  const doc = await trackingService.create(Number(req.params.id), req.body, req.actor, auditContext(req));
  res.status(201).json(doc);
}));

router.post("/:id/tracking/retry", authenticate, validateParams(idParam), asyncHandler(async (req, res) => {
  res.json(await ordersService.pendingTracking(Number(req.params.id), req.actor, auditContext(req)));
}));

router.get("/:id/tracking/:trackingId", authenticate, asyncHandler(async (req, res) => {
  res.json(await trackingService.getById(Number(req.params.id), req.params.trackingId, req.actor));
}));

router.patch("/:id/tracking/:trackingId", authenticate, validateBody(trackingUpdateSchema), asyncHandler(async (req, res) => {
  res.json(await trackingService.update(Number(req.params.id), req.params.trackingId, req.body, req.actor, auditContext(req)));
}));

router.delete("/:id/tracking/:trackingId", authenticate, asyncHandler(async (req, res) => {
  res.json(await trackingService.remove(Number(req.params.id), req.params.trackingId, req.actor, auditContext(req)));
}));

module.exports = router;
