import { describe, expect, it } from "vitest";
import { makeRateLimiter } from "../../src/lib/rateLimit.js";

describe("makeRateLimiter (in memory)", () => {
  it("allows 5 hits, blocks the 6th, and counts each key separately", async () => {
    const limiter = makeRateLimiter("test", 5, 10_000);
    for (let i = 0; i < 5; i++) expect((await limiter.hit("user-1")).limited).toBe(false);
    expect((await limiter.hit("user-1")).limited).toBe(true);
    expect((await limiter.hit("user-2")).limited).toBe(false);
  });

  it("says how long to wait", async () => {
    const limiter = makeRateLimiter("test", 1, 10_000);
    expect(await limiter.hit("a")).toEqual({ limited: false, secondsToWait: 0 });
    const blocked = await limiter.hit("a");
    expect(blocked.limited).toBe(true);
    expect(blocked.secondsToWait).toBeGreaterThan(0);
    expect(blocked.secondsToWait).toBeLessThanOrEqual(10);
  });
});
