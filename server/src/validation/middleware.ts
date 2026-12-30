import type { RequestHandler } from "express";
import type { ZodType } from "zod";
import { validationMessage } from "./index.js";

// Bind parsing and dispatch so handlers receive the schema's output type.
export function validateBody<Body, Params = Record<string, string>>(
  schema: ZodType<Body>,
  handler?: RequestHandler<Params, unknown, NoInfer<Body>>,
): RequestHandler<Params, unknown, Body> {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      res.status(400).json({ message: validationMessage(result.error) });
      return;
    }
    req.body = result.data;
    if (handler) return handler(req, res, next);
    return next();
  };
}
