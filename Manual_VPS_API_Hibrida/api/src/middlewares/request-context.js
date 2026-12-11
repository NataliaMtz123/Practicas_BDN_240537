"use strict";

const { randomUUID } = require("node:crypto");
const { normalizeIp } = require("../utils/http");

function requestContext(req, res, next) {
  req.requestId = `req-${randomUUID()}`;
  req.startedAt = process.hrtime.bigint();
  req.clientIp = normalizeIp(req.ip || req.socket?.remoteAddress);
  req.actor = null;
  res.setHeader("X-Request-Id", req.requestId);
  res.setHeader("X-Powered-By", "E-Commerce-U3");
  next();
}

function elapsedMs(req) {
  if (!req.startedAt) return null;
  return Number((process.hrtime.bigint() - req.startedAt) / 1000000n);
}

module.exports = { requestContext, elapsedMs };
