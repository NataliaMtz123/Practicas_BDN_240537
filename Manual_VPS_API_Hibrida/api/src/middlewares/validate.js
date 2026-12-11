"use strict";

const { ZodError } = require("zod");
const { errors } = require("../utils/errors");

function formatIssues(error) {
  return error.issues.flatMap((issue) => {
    // Zod reporta las claves sobrantes de un objeto estricto en la raíz.
    // Se expanden para que el cliente reciba el campo exacto rechazado.
    if (issue.code === "unrecognized_keys" && Array.isArray(issue.keys)) {
      return issue.keys.map((key) => ({
        path: [...issue.path, key].join(".") || key,
        message: `Campo no permitido: ${key}`,
        code: issue.code
      }));
    }
    return [{
      path: issue.path.join(".") || "(raíz)",
      message: issue.message,
      code: issue.code
    }];
  });
}

function validate(schema, source = "body") {
  return (req, res, next) => {
    try {
      const parsed = schema.parse(req[source] ?? {});
      if (source === "query") req.validatedQuery = parsed;
      else req[source] = parsed;
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        return next(errors.unprocessable("Datos inválidos", formatIssues(error)));
      }
      return next(error);
    }
  };
}

const validateBody = (schema) => validate(schema, "body");
const validateParams = (schema) => validate(schema, "params");
const validateQuery = (schema) => validate(schema, "query");

module.exports = { validate, validateBody, validateParams, validateQuery, formatIssues };
