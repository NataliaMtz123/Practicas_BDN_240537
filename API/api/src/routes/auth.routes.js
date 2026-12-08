"use strict";

const express = require("express");
const rateLimit = require("express-rate-limit");
const config = require("../config/env");
const { asyncHandler } = require("../utils/errors");
const { authenticate } = require("../middlewares/auth");
const { validateBody } = require("../middlewares/validate");
const { auditContext } = require("../audit/context");
const authService = require("../services/auth.service");
const usersService = require("../services/users.service");
const {
  loginSchema, registerSchema, changePasswordSchema, ownProfileSchema
} = require("../validators");

const router = express.Router();

const loginLimiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.loginMax,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true
});

router.post("/login", loginLimiter, validateBody(loginSchema), asyncHandler(async (req, res) => {
  const result = await authService.login(req.body.identifier, req.body.password, auditContext(req));
  res.status(200).json(result);
}));

router.post("/register", validateBody(registerSchema), asyncHandler(async (req, res) => {
  const result = await authService.register(req.body, auditContext(req));
  res.status(201).json(result);
}));

router.get("/me", authenticate, asyncHandler(async (req, res) => {
  const profile = await authService.getProfile(req.actor.id);
  res.status(200).json({ user: profile, actor: req.actor });
}));

router.patch("/me", authenticate, validateBody(ownProfileSchema), asyncHandler(async (req, res) => {
  const user = await usersService.updateOwnProfile(req.actor, req.body, auditContext(req));
  res.status(200).json({ user, actor: req.actor });
}));

router.post("/password", authenticate, validateBody(changePasswordSchema), asyncHandler(async (req, res) => {
  const result = await authService.changePassword(
    req.actor, req.body.current_password, req.body.new_password, auditContext(req)
  );
  res.status(200).json(result);
}));

router.post("/logout", authenticate, asyncHandler(async (req, res) => {
  await authService.revokeTokens(req.actor, auditContext(req));
  res.status(200).json({ revoked: true });
}));

module.exports = router;
