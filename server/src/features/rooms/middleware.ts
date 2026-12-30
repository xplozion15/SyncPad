import { fromNodeHeaders } from "better-auth/node";
import type { Request } from "express";
import { auth } from "../auth/auth.js";

const sessions = new WeakMap<Request, ReturnType<typeof readSession>>();
function readSession(request: Request) {
  return auth.api.getSession({ headers: fromNodeHeaders(request.headers) });
}
function getSession(request: Request) {
  const session = sessions.get(request) ?? readSession(request);
  sessions.set(request, session);
  return session;
}

export { getSession };
