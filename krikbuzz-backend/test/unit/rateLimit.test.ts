import { describe, expect, it } from "vitest";
import { makeRateLimiter } from "../../src/lib/rateLimit.js";

describe("makeRateLimiter", () => {
  it("allows 5 hits, blocks the 6th, and counts each key separately", () => {
    const isLimited = makeRateLimiter(5, 10_000);
    for (let i = 0; i < 5; i++) expect(isLimited("user-1")).toBe(false);
    expect(isLimited("user-1")).toBe(true);
    expect(isLimited("user-2")).toBe(false);
  });
});
