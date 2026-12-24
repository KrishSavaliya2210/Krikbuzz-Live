import { createClient } from "redis";

// One shared Redis connection. Redis is optional: with no REDIS_URL, getRedis() returns null
// and the app runs as a single server (everything in memory).

type RedisClient = ReturnType<typeof createClient>;
let client: RedisClient | null = null;

export async function connectRedis(url: string) {
  if (!url) return;

  client = createClient({ url, socket: { connectTimeout: 5000 } });
  client.on("error", (error) => console.error("Redis error:", error.message)); // it reconnects by itself
  await client.connect(); // throws if Redis is wrong or down, so a bad setting is noticed at start
}

// The connection, or null when Redis is not used or is reconnecting right now.
export function getRedis() {
  return client?.isReady ? client : null;
}

export async function closeRedis() {
  const old = client;
  client = null;
  if (old?.isOpen) await old.quit();
}
