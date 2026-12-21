import argon2 from "argon2";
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

async function getSession(request: Request) {
  return auth.api.getSession({ headers: requestHeaders(request) });
}

async function canAccessProtectedRoom(request: Request, password: unknown, hash: string) {
  const session = await getSession(request);
  if (!session || typeof password !== "string") return false;
  return argon2.verify(hash, password);
}

export { canAccessProtectedRoom, getSession };
