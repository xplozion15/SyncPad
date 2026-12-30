import "dotenv/config";
import type { IncomingMessage } from "node:http";
import type { RequestHandler, ErrorRequestHandler } from "express";
import ipaddr from "ipaddr.js";
import { createClient } from "redis";
import {
  RateLimiterMemory,
  RateLimiterRedis,
  RateLimiterRes,
} from "rate-limiter-flexible";
import { getSession } from "./features/rooms/middleware.js";

export function setting(name: string, fallback: number, min = 1) {
  const value = Number(process.env[name] ?? fallback);
  if (!Number.isSafeInteger(value) || value < min)
    throw new Error(`Invalid ${name}`);
  return value;
}

const hops = setting(
  "TRUST_PROXY_HOPS",
  process.env.RENDER === "true" ? 1 : 0,
  0,
);
export function network(req: IncomingMessage) {
  const forwarded = req.headers["x-forwarded-for"]?.toString().split(",");
  const remote = req.socket.remoteAddress;
  const address = (hops && forwarded?.at(-hops)?.trim()) || remote;
  if (!address || !ipaddr.isValid(address)) return "unknown";
  const ip = ipaddr.process(address);
  return ip.kind() === "ipv6"
    ? ip.toByteArray().slice(0, 8).join(".") + "/64"
    : ip.toString();
}

if (
  !process.env.REDIS_URL &&
  (process.env.NODE_ENV === "production" || process.env.RENDER === "true")
) {
  throw new Error("Set REDIS_URL for rate limiting in production.");
}
export const redis = process.env.REDIS_URL
  ? createClient({
      url: process.env.REDIS_URL,
      disableOfflineQueue: true,
    })
  : undefined;
if (redis) {
  redis.on("error", (error) =>
    console.error("Rate limit store unavailable", error.message),
  );
  void redis.connect().catch(() => console.error("Could not connect to Redis"));
}

function limiter(
  name: string,
  points: number,
  duration = 60,
  blockDuration = 0,
) {
  const options = {
    keyPrefix: "syncpad:" + name,
    points: setting("LIMIT_" + name, points),
    duration,
    blockDuration,
  };
  return redis
    ? new RateLimiterRedis({
        ...options,
        storeClient: redis,
        useRedisPackage: true,
        rejectIfRedisNotReady: true,
      })
    : new RateLimiterMemory(options);
}

export const limits = {
  create: limiter("CREATE", 10),
  lookup: limiter("LOOKUP", 120),
  access: limiter("ACCESS", 30),
  token: limiter("TOKEN", 60),
  summary: limiter("SUMMARY", 5),
  network: limiter("ROOM_NETWORK", 600),
  password: limiter("PASSWORD", 5, 300, 300),
  socket: limiter("SOCKET", 60),
};

export class Busy extends Error {
  constructor(
    readonly seconds: number,
    readonly unavailable = false,
  ) {
    super("Request throttled");
  }
}

export async function checked<T>(operation: Promise<T>) {
  try {
    return await operation;
  } catch (error) {
    if (error instanceof RateLimiterRes)
      throw new Busy(Math.max(1, Math.ceil(error.msBeforeNext / 1000)));
    console.error("Rate limiter failed", error);
    throw new Busy(5, true);
  }
}

export const networkGuard: RequestHandler = async (req, _res, next) => {
  await checked(limits.network.consume(network(req)));
  next();
};

export async function consumeRoomLimit(
  req: import("express").Request,
  bucket: typeof limits.create,
) {
  const session = await getSession(req);
  const key = session ? "account:" + session.user.id : "ip:" + network(req);
  await checked(bucket.consume(key));
}
export function roomGuard(bucket: typeof limits.create): RequestHandler {
  return async (req, _res, next) => {
    await consumeRoomLimit(req, bucket);
    next();
  };
}

export const limitError: ErrorRequestHandler = (error, _req, res, next) => {
  if (!(error instanceof Busy)) return next(error);
  const message = error.unavailable
    ? "Service temporarily unavailable."
    : "Too many requests.";
  res
    .set("Retry-After", String(error.seconds))
    .status(error.unavailable ? 503 : 429)
    .json({
      message: `${message} Try again in ${error.seconds} seconds.`,
      retryAfter: error.seconds,
    });
};
