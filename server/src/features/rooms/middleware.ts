import type { Request } from "express";
import { auth } from "../auth/auth.js";

function requestHeaders(request: Request) {
  const headers = new Headers();
  for (const [key, value] of Object.entries(request.headers)) {
    if (typeof value === "string") headers.set(key, value);
    else if (Array.isArray(value)) headers.set(key, value.join(", "));
  }
  return headers;
}

const sessions = new WeakMap<Request, ReturnType<typeof readSession>>();
function readSession(request: Request) {
  return auth.api.getSession({ headers: requestHeaders(request) });
}
function getSession(request: Request) {
  const session = sessions.get(request) ?? readSession(request);
  sessions.set(request, session);
  return session;
}

export { getSession };
