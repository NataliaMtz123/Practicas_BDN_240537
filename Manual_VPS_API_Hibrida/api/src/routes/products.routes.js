"use strict";

const express = require("express");
const { asyncHandler } = require("../utils/errors");
const { authenticate, optionalAuth } = require("../middlewares/auth");
const { authorize } = require("../middlewares/authorize");
const { validateBody, validateParams } = require("../middlewares/validate");
const { auditContext } = require("../audit/context");
const productsService = require("../services/products.service");
const reviewsService = require("../services/mongo/reviews.service");
const hybridService = require("../services/hybrid.service");
const { idParam, productCategoryParams, productProviderParams, productProviderSchema, productProviderUpdateSchema,
  productCreateSchema, productUpdateSchema, reviewCreateSchema, reviewUpdateSchema } = require("../validators");

const router = express.Router();

router.get("/", optionalAuth, asyncHandler(async (req, res) => {
  res.json(await productsService.list(req.query));
}));

router.post("/", authenticate, authorize("seller", "admin", "superadmin"), validateBody(productCreateSchema), asyncHandler(async (req, res) => {
  const product = await productsService.create(req.body, req.actor, auditContext(req));
  res.status(201).json(product);
}));

router.get("/:id", optionalAuth, validateParams(idParam), asyncHandler(async (req, res) => {
  res.json(await productsService.getById(Number(req.params.id)));
}));

router.patch("/:id", authenticate, authorize("seller", "admin", "superadmin"), validateParams(idParam), validateBody(productUpdateSchema), asyncHandler(async (req, res) => {
  res.json(await productsService.update(Number(req.params.id), req.body, req.actor, auditContext(req)));
}));

router.delete("/:id", authenticate, authorize("seller", "admin", "superadmin"), validateParams(idParam), asyncHandler(async (req, res) => {
  res.json(await productsService.remove(Number(req.params.id), req.actor, auditContext(req)));
}));

router.get("/:id/detail", optionalAuth, validateParams(idParam), asyncHandler(async (req, res) => {
  res.json(await hybridService.productDetail(Number(req.params.id), req.actor));
}));

router.get("/:id/categories", optionalAuth, validateParams(idParam), asyncHandler(async (req, res) => {
  const product = await productsService.getById(Number(req.params.id));
  res.json({ product_id: product.id, data: product.categories.filter((category) => category.status) });
}));

router.put("/:id/categories/:categoryId", authenticate, validateParams(productCategoryParams), asyncHandler(async (req, res) => {
  res.status(200).json(await productsService.assignCategory(
    Number(req.params.id), Number(req.params.categoryId), req.actor, auditContext(req)
  ));
}));

router.delete("/:id/categories/:categoryId", authenticate, validateParams(productCategoryParams), asyncHandler(async (req, res) => {
  res.json(await productsService.removeCategory(
    Number(req.params.id), Number(req.params.categoryId), req.actor, auditContext(req)
  ));
}));

router.get("/:id/providers", optionalAuth, validateParams(idParam), asyncHandler(async (req, res) => {
  const product = await productsService.getById(Number(req.params.id));
  res.json({ product_id: product.id, data: product.providers });
}));

router.post("/:id/providers", authenticate, authorize("admin", "superadmin"), validateParams(idParam), validateBody(productProviderSchema), asyncHandler(async (req, res) => {
  res.status(201).json(await productsService.addProvider(
    Number(req.params.id), req.body, req.actor, auditContext(req)
  ));
}));

router.patch("/:id/providers/:providerId", authenticate, authorize("admin", "superadmin"), validateParams(productProviderParams), validateBody(productProviderUpdateSchema), asyncHandler(async (req, res) => {
  res.json(await productsService.updateProvider(
    Number(req.params.id), Number(req.params.providerId), req.body, req.actor, auditContext(req)
  ));
}));

router.delete("/:id/providers/:providerId", authenticate, authorize("admin", "superadmin"), validateParams(productProviderParams), asyncHandler(async (req, res) => {
  res.json(await productsService.removeProvider(
    Number(req.params.id), Number(req.params.providerId), req.actor, auditContext(req)
  ));
}));

router.get("/:id/reviews", optionalAuth, validateParams(idParam), asyncHandler(async (req, res) => {
  res.json(await reviewsService.list(Number(req.params.id), req.query, req.actor));
}));

router.post("/:id/reviews", authenticate, validateParams(idParam), validateBody(reviewCreateSchema), asyncHandler(async (req, res) => {
  const review = await reviewsService.create(Number(req.params.id), req.body, req.actor, auditContext(req));
  res.status(201).json(review);
}));

router.get("/:id/reviews/:reviewId", optionalAuth, asyncHandler(async (req, res) => {
  res.json(await reviewsService.getById(Number(req.params.id), req.params.reviewId, req.actor));
}));

router.patch("/:id/reviews/:reviewId", authenticate, validateBody(reviewUpdateSchema), asyncHandler(async (req, res) => {
  res.json(await reviewsService.update(Number(req.params.id), req.params.reviewId, req.body, req.actor, auditContext(req)));
}));

router.delete("/:id/reviews/:reviewId", authenticate, asyncHandler(async (req, res) => {
  res.json(await reviewsService.remove(Number(req.params.id), req.params.reviewId, req.actor, auditContext(req)));
}));

module.exports = router;
