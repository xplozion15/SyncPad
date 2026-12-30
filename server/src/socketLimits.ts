import { randomUUID } from "node:crypto";
import type { WebSocket } from "ws";
import { Busy, checked, limits, redis, setting } from "./limits.js";

const concurrent = setting("LIMIT_CONCURRENT", 30);
const rate = setting("LIMIT_MESSAGES", 100);
const capacity = setting("LIMIT_BURST", 200);
const local = new Map<string, number>();

// A socket never moves between workers. Keep this hot path synchronous.
export function messageBudget() {
  let tokens = capacity;
  let last = performance.now();
  return () => {
    const now = performance.now();
    tokens = Math.min(capacity, tokens + ((now - last) * rate) / 1000);
    last = now;
    if (tokens < 1) return false;
    tokens--;
    return true;
  };
}

// Atomic lease acquisition. Crashed workers lose their slots after 90 seconds.
const acquire = `
redis.replicate_commands()
local now = tonumber(redis.call('TIME')[1])
redis.call('ZREMRANGEBYSCORE',KEYS[1],'-inf',now)
if redis.call('ZCARD',KEYS[1]) >= tonumber(ARGV[1]) then return 0 end
redis.call('ZADD',KEYS[1],now+90,ARGV[2])
redis.call('EXPIRE',KEYS[1],90)
return 1`;

type Lease = { release: () => void; maintain?: (socket: WebSocket) => void };
export async function admit(ip: string): Promise<Lease> {
  await checked(limits.socket.consume(ip));
  const store = redis;
  if (!store) {
    const count = local.get(ip) ?? 0;
    if (count >= concurrent) throw new Busy(10);
    local.set(ip, count + 1);
    return {
      release() {
        const remaining = (local.get(ip) ?? 1) - 1;
        if (remaining) local.set(ip, remaining);
        else local.delete(ip);
      },
    };
  }
  const key = "syncpad:live:" + ip;
  const id = randomUUID();
  const ok = await checked(
    store.eval(acquire, { keys: [key], arguments: [String(concurrent), id] }),
  );
  if (!ok) throw new Busy(10);
  return {
    release() {
      void store.zRem(key, id).catch(() => {
        /* expires automatically */
      });
    },
    maintain(socket) {
      const timer = setInterval(async () => {
        try {
          const updated = await store.eval(
            `
          redis.replicate_commands()
          if not redis.call("ZSCORE",KEYS[1],ARGV[1]) then return 0 end
          redis.call("ZADD",KEYS[1],tonumber(redis.call("TIME")[1])+90,ARGV[1])
          return redis.call("EXPIRE",KEYS[1],90)`,
            { keys: [key], arguments: [id] },
          );
          if (!updated) socket.close(1013, "Lease expired");
        } catch {
          socket.close(1013, "Service temporarily unavailable");
        }
      }, 30000);
      socket.once("close", () => clearInterval(timer));
    },
  };
}
