import { describe, expect, it } from "vitest";
import { makeRateLimiter } from "../../src/lib/rateLimit.js";

describe("makeRateLimiter", () => {
  it("allows 5 hits, blocks the 6th, and counts each key separately", () => {
    const limiter = makeRateLimiter(5, 10_000);
    for (let i = 0; i < 5; i++) expect(limiter.isLimited("user-1")).toBe(false);
    expect(limiter.isLimited("user-1")).toBe(true);
    expect(limiter.isLimited("user-2")).toBe(false);
  });

  it("says how long to wait", () => {
    const limiter = makeRateLimiter(1, 10_000);
    expect(limiter.secondsToWait("a")).toBe(0);
    limiter.isLimited("a");
    limiter.isLimited("a"); // blocked
    expect(limiter.secondsToWait("a")).toBeGreaterThan(0);
    expect(limiter.secondsToWait("a")).toBeLessThanOrEqual(10);
  });
});
