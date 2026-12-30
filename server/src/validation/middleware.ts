import type { RequestHandler } from "express";
import type { ZodType } from "zod";
import { validationMessage } from "./index.js";

export function validateBody(schema: ZodType): RequestHandler {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      res.status(400).json({ message: validationMessage(result.error) });
      return;
    }
    req.body = result.data;
    next();
  };
}
