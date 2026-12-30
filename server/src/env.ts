import "dotenv/config";
import { z } from "zod";

const positiveInt = z.coerce.number().int().positive();
const production =
  process.env.NODE_ENV === "production" || process.env.RENDER === "true";
const redisUrl = z.url({ protocol: /^rediss?$/ });
const schema = z.object({
  DATABASE_URL: z.url({ protocol: /^postgres(ql)?$/ }),
  BETTER_AUTH_SECRET: z.string().min(32),
  BETTER_AUTH_URL: z.url({ protocol: /^https?$/ }).optional(),
  COLLABORATION_TOKEN_SECRET: z.string().min(32).optional(),
  CLIENT_ORIGIN: z
    .url({ protocol: /^https?$/ })
    .default("http://localhost:5173")
    .transform((url) => new URL(url).origin),
  PORT: positiveInt.max(65535).default(3000),
  REDIS_URL: production ? redisUrl : redisUrl.optional(),
  TRUST_PROXY_HOPS: z.coerce
    .number()
    .int()
    .nonnegative()
    .default(process.env.RENDER === "true" ? 1 : 0),
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z.string().min(1).default("gemini-3.5-flash-lite"),
  LIMIT_CREATE: positiveInt.default(10),
  LIMIT_LOOKUP: positiveInt.default(120),
  LIMIT_ACCESS: positiveInt.default(30),
  LIMIT_TOKEN: positiveInt.default(60),
  LIMIT_SUMMARY: positiveInt.default(5),
  LIMIT_ROOM_NETWORK: positiveInt.default(600),
  LIMIT_PASSWORD: positiveInt.default(5),
  LIMIT_SOCKET: positiveInt.default(60),
  LIMIT_CONCURRENT: positiveInt.default(30),
  LIMIT_MESSAGES: positiveInt.default(100),
  LIMIT_BURST: positiveInt.default(200),
  SOCKET_MAX_BYTES: positiveInt.default(8 * 1024 * 1024),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  // Never log the input values, which may include credentials.
  const keys = parsed.error.issues.map((issue) => issue.path.join("."));
  throw new Error(`Missing or invalid server settings: ${keys.join(", ")}`);
}

export const env = parsed.data;
