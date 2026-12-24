import { randomUUID } from "node:crypto";
import { getRedis } from "./redis.js";

// Allows `max` hits per `windowMs` for each key (for example a user id or an IP address).
// With Redis, the count is shared by all servers, so two servers do not allow twice the limit.
// Without Redis (or if Redis is down), each server counts on its own, in memory.

// Runs inside Redis in one step, so two servers cannot both take the last free place.
// Returns {1, millisecondsToWait} when blocked, {0, 0} when allowed.
const SLIDING_WINDOW = `
local time = redis.call('TIME')
local now = tonumber(time[1]) * 1000 + math.floor(tonumber(time[2]) / 1000)
local window = tonumber(ARGV[1])
redis.call('ZREMRANGEBYSCORE', KEYS[1], 0, now - window)
if redis.call('ZCARD', KEYS[1]) >= tonumber(ARGV[2]) then
  local oldest = redis.call('ZRANGE', KEYS[1], 0, 0, 'WITHSCORES')
  return {1, tonumber(oldest[2]) + window - now}
end
redis.call('ZADD', KEYS[1], now, ARGV[3])
redis.call('PEXPIRE', KEYS[1], window)
return {0, 0}
`;

export type RateResult = { limited: boolean; secondsToWait: number };

export function makeRateLimiter(name: string, max: number, windowMs: number) {
  const hits = new Map<string, number[]>(); // key -> times of recent hits (memory version)

  function hitInMemory(key: string): RateResult {
    const now = Date.now();
    const recent = (hits.get(key) ?? []).filter((time) => now - time < windowMs);

    if (recent.length >= max) {
      hits.set(key, recent);
      return { limited: true, secondsToWait: Math.max(1, Math.ceil((recent[0] + windowMs - now) / 1000)) };
    }

    recent.push(now);
    hits.set(key, recent);
    return { limited: false, secondsToWait: 0 };
  }

  // Counts one hit for this key. Say "limited" when the key is over the limit.
  async function hit(key: string): Promise<RateResult> {
    const redis = getRedis();
    if (!redis) return hitInMemory(key);

    try {
      const [blocked, waitMs] = (await redis.eval(SLIDING_WINDOW, {
        keys: [`rl:${name}:${key}`],
        arguments: [String(windowMs), String(max), randomUUID()],
      })) as [number, number];
      return blocked ? { limited: true, secondsToWait: Math.max(1, Math.ceil(waitMs / 1000)) } : { limited: false, secondsToWait: 0 };
    } catch (error) {
      console.error("Rate limit fell back to memory:", (error as Error).message);
      return hitInMemory(key);
    }
  }

  return { hit };
}
