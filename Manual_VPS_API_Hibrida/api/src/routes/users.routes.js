"use strict";

const express = require("express");
const { asyncHandler } = require("../utils/errors");
const { authenticate } = require("../middlewares/auth");
const { authorize } = require("../middlewares/authorize");
const { validateBody, validateParams } = require("../middlewares/validate");
const { auditContext } = require("../audit/context");
const usersService = require("../services/users.service");
const addressesService = require("../services/addresses.service");
const mongoAddresses = require("../services/mongo/addresses.service");
const hybridService = require("../services/hybrid.service");
const { idParam, userAdminCreateSchema, userUpdateSchema, sqlAddressCreateSchema, sqlAddressUpdateSchema, mongoAddressSchema, mongoAddressUpdateSchema } = require("../validators");

const router = express.Router();

router.get("/", authenticate, authorize("superadmin", "admin"), asyncHandler(async (req, res) => {
  res.json(await usersService.list(req.query, req.actor));
}));

router.post("/", authenticate, authorize("superadmin", "admin"), validateBody(userAdminCreateSchema), asyncHandler(async (req, res) => {
  const user = await usersService.create(req.body, req.actor, auditContext(req));
  res.status(201).json(user);
}));

router.get("/:id", authenticate, validateParams(idParam), asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  if (Number(req.actor.id) !== id && !["superadmin", "admin", "support"].includes(req.actor.role)) {
    const { errors } = require("../utils/errors");
    throw errors.forbidden("Solo puede consultar su propio perfil");
  }
  res.json(await usersService.getById(id, req.actor));
}));

router.patch("/:id", authenticate, authorize("superadmin", "admin"), validateParams(idParam), validateBody(userUpdateSchema), asyncHandler(async (req, res) => {
  res.json(await usersService.update(Number(req.params.id), req.body, req.actor, auditContext(req)));
}));

router.delete("/:id", authenticate, authorize("superadmin", "admin"), validateParams(idParam), asyncHandler(async (req, res) => {
  res.json(await usersService.deactivate(Number(req.params.id), req.actor, auditContext(req)));
}));

router.get("/:id/stats", authenticate, asyncHandler(async (req, res) => {
  const id = Number(req.params.id);
  if (Number(req.actor.id) !== id && !["superadmin", "admin", "support"].includes(req.actor.role)) {
    const { errors } = require("../utils/errors");
    throw errors.forbidden();
  }
  res.json(await usersService.stats(id));
}));

// Vista híbrida de perfil: identidad SQL + domicilios y reseñas NoSQL.
router.get("/:id/profile", authenticate, asyncHandler(async (req, res) => {
  res.json(await hybridService.profile(Number(req.params.id), req.actor));
}));

// Domicilios relacionales (tb_user_addresses)
router.get("/:id/addresses", authenticate, asyncHandler(async (req, res) => {
  res.json(await addressesService.list(Number(req.params.id), req.actor, req.query));
}));

router.post("/:id/addresses", authenticate, validateBody(sqlAddressCreateSchema), asyncHandler(async (req, res) => {
  const address = await addressesService.create(Number(req.params.id), req.body, req.actor, auditContext(req));
  res.status(201).json(address);
}));

router.get("/:id/addresses/:addressId", authenticate, asyncHandler(async (req, res) => {
  res.json(await addressesService.getById(Number(req.params.id), Number(req.params.addressId), req.actor));
}));

router.patch("/:id/addresses/:addressId", authenticate, validateBody(sqlAddressUpdateSchema), asyncHandler(async (req, res) => {
  res.json(await addressesService.update(Number(req.params.id), Number(req.params.addressId), req.body, req.actor, auditContext(req)));
}));

router.delete("/:id/addresses/:addressId", authenticate, asyncHandler(async (req, res) => {
  res.json(await addressesService.remove(Number(req.params.id), Number(req.params.addressId), req.actor, auditContext(req)));
}));

// Domicilios NoSQL (col_users_adress)
router.get("/:id/nosql-addresses", authenticate, asyncHandler(async (req, res) => {
  res.json(await mongoAddresses.list(Number(req.params.id), req.query, req.actor));
}));

router.post("/:id/nosql-addresses", authenticate, validateBody(mongoAddressSchema), asyncHandler(async (req, res) => {
  const address = await mongoAddresses.create(Number(req.params.id), req.body, req.actor, auditContext(req));
  res.status(201).json(address);
}));

router.get("/:id/nosql-addresses/:addressId", authenticate, asyncHandler(async (req, res) => {
  res.json(await mongoAddresses.getById(Number(req.params.id), req.params.addressId, req.actor));
}));

router.patch("/:id/nosql-addresses/:addressId", authenticate, validateBody(mongoAddressUpdateSchema), asyncHandler(async (req, res) => {
  res.json(await mongoAddresses.update(Number(req.params.id), req.params.addressId, req.body, req.actor, auditContext(req)));
}));

router.delete("/:id/nosql-addresses/:addressId", authenticate, asyncHandler(async (req, res) => {
  res.json(await mongoAddresses.remove(Number(req.params.id), req.params.addressId, req.actor, auditContext(req)));
}));

module.exports = router;
