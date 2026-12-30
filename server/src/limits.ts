import { env } from "./env.js";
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

export function network(req: IncomingMessage) {
  const hops = env.TRUST_PROXY_HOPS;
  const forwarded = req.headers["x-forwarded-for"]?.toString().split(",");
  const remote = req.socket.remoteAddress;
  const address = (hops && forwarded?.at(-hops)?.trim()) || remote;
  if (!address || !ipaddr.isValid(address)) return "unknown";
  const ip = ipaddr.process(address);
  return ip.kind() === "ipv6"
    ? ip.toByteArray().slice(0, 8).join(".") + "/64"
    : ip.toString();
}

export const redis = env.REDIS_URL
  ? createClient({
      url: env.REDIS_URL,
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
    points,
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
  create: limiter("CREATE", env.LIMIT_CREATE),
  lookup: limiter("LOOKUP", env.LIMIT_LOOKUP),
  access: limiter("ACCESS", env.LIMIT_ACCESS),
  token: limiter("TOKEN", env.LIMIT_TOKEN),
  summary: limiter("SUMMARY", env.LIMIT_SUMMARY),
  network: limiter("ROOM_NETWORK", env.LIMIT_ROOM_NETWORK),
  password: limiter("PASSWORD", env.LIMIT_PASSWORD, 300, 300),
  socket: limiter("SOCKET", env.LIMIT_SOCKET),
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
