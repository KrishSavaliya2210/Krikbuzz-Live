import { createClient } from "redis";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { closeRedis, connectRedis, getRedis } from "../../src/lib/redis.js";
import { makeRateLimiter } from "../../src/lib/rateLimit.js";
import { makeBus, type BusEvent } from "../../src/ws/bus.js";

// These tests need a Redis server (redis://localhost:6379). Without one they are skipped, not failed.
// They use database 15 and their own names, so they cannot touch anything else.
const URL = process.env.TEST_REDIS_URL ?? "redis://localhost:6379/15";

async function redisIsUp() {
  const probe = createClient({ url: URL, socket: { connectTimeout: 800, reconnectStrategy: false } });
  probe.on("error", () => {});
  try {
    await probe.connect();
    await probe.quit();
    return true;
  } catch {
    return false;
  }
}
const available = await redisIsUp();
const unique = () => `test-${Date.now()}-${Math.random().toString(36).slice(2)}`;
const ball = (seq: number) => ({ kind: "ball", ball: { matchId: "demo", seq } }) as unknown as BusEvent;
const waitFor = async (condition: () => boolean, ms = 5000) => {
  for (const start = Date.now(); !condition() && Date.now() - start < ms; ) await new Promise((r) => setTimeout(r, 20));
  expect(condition()).toBe(true);
};

describe.skipIf(!available)("with Redis", () => {
  beforeAll(async () => {
    await connectRedis(URL);
  });
  afterAll(async () => {
    await closeRedis();
  });

  describe("rate limit shared by two servers", () => {
    it("two servers together allow only 5 messages, not 5 each", async () => {
      const name = unique();
      const serverA = makeRateLimiter(name, 5, 10_000);
      const serverB = makeRateLimiter(name, 5, 10_000); // a second server has its own limiter object

      const results = [];
      for (let i = 0; i < 6; i++) results.push((await (i % 2 ? serverB : serverA).hit("fan-1")).limited);
      expect(results).toEqual([false, false, false, false, false, true]);

      expect((await serverA.hit("fan-2")).limited).toBe(false); // another fan is not affected
    });

    it("tells the fan how long to wait", async () => {
      const limiter = makeRateLimiter(unique(), 1, 10_000);
      await limiter.hit("a");
      const blocked = await limiter.hit("a");
      expect(blocked.limited).toBe(true);
      expect(blocked.secondsToWait).toBeGreaterThanOrEqual(9);
      expect(blocked.secondsToWait).toBeLessThanOrEqual(10);
    });

    it("lets a fan in again after the window", async () => {
      const limiter = makeRateLimiter(unique(), 1, 300);
      await limiter.hit("a");
      expect((await limiter.hit("a")).limited).toBe(true);
      await new Promise((r) => setTimeout(r, 400));
      expect((await limiter.hit("a")).limited).toBe(false);
    });
  });

  describe("the event bus between two servers", () => {
    it("an event made on one server reaches the fans of both, in order", async () => {
      const channel = unique();
      const serverA = makeBus(channel);
      const serverB = makeBus(channel);
      const gotA: number[] = [];
      const gotB: number[] = [];
      serverA.setHandlers((event) => gotA.push((event as { ball: { seq: number } }).ball.seq), () => {});
      serverB.setHandlers((event) => gotB.push((event as { ball: { seq: number } }).ball.seq), () => {});
      await serverA.start();
      await serverB.start();

      for (let seq = 1; seq <= 50; seq++) serverA.publish(ball(seq)); // only A creates events
      await waitFor(() => gotA.length === 50 && gotB.length === 50);

      const expected = Array.from({ length: 50 }, (_, i) => i + 1);
      expect(gotA).toEqual(expected);
      expect(gotB).toEqual(expected);

      await serverA.stop();
      await serverB.stop();
    });

    it("tells the hub when Redis comes back, and keeps delivering afterwards", async () => {
      const channel = unique();
      const bus = makeBus(channel);
      const got: number[] = [];
      let reconnects = 0;
      bus.setHandlers((event) => got.push((event as { ball: { seq: number } }).ball.seq), () => reconnects++);
      await bus.start();

      // Redis cuts the subscriber connection (like a network problem).
      await getRedis()!.sendCommand(["CLIENT", "KILL", "TYPE", "pubsub"]);
      await waitFor(() => reconnects === 1);

      bus.publish(ball(7));
      await waitFor(() => got.includes(7));
      await bus.stop();
    });
  });
});

describe("without Redis", () => {
  it("the bus gives the event straight to this server's own fans", async () => {
    // (Redis is closed here or never opened in this process section, so publish goes local.)
    await closeRedis();
    const bus = makeBus(unique());
    const got: number[] = [];
    bus.setHandlers((event) => got.push((event as { ball: { seq: number } }).ball.seq), () => {});
    await bus.start(); // does nothing
    bus.publish(ball(1));
    bus.publish(ball(2));
    expect(got).toEqual([1, 2]); // immediately, no waiting
  });
});
