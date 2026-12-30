import { toNodeHandler } from "better-auth/node";
import { Router } from "express";
import {
  signInSchema,
  signUpSchema,
} from "../../validation/index.js";
import { validateBody } from "../../validation/middleware.js";
import { auth } from "./auth.js";

const authRouter = Router();

authRouter.post("/sign-in/email", validateBody(signInSchema));
authRouter.post("/sign-up/email", validateBody(signUpSchema));
authRouter.all("/*splat", toNodeHandler(auth));

export { authRouter };
