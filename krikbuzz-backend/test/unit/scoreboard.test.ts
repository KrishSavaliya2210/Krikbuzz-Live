import { describe, expect, it } from "vitest";
import { applyDelivery, bucketFor, formatOvers, isBucket, runRate, scorePrediction } from "../../src/scoring/scoreboard.js";

describe("overs", () => {
  it("count legal balls only", () => {
    expect(formatOvers(0)).toBe("0.0");
    expect(formatOvers(5)).toBe("0.5");
    expect(formatOvers(6)).toBe("1.0");
    expect(formatOvers(20)).toBe("3.2");
  });
});

describe("applyDelivery", () => {
  it("a wide adds a run but not a legal ball", () => {
    const after = applyDelivery({ runs: 10, wickets: 1, legalBalls: 5 }, { runsBat: 0, extraRuns: 1, legal: false, wicket: false });
    expect(after).toMatchObject({ runs: 11, wickets: 1, legalBalls: 5, overs: "0.5" });
  });

  it("a no-ball with a four adds 5 runs but not a legal ball", () => {
    const after = applyDelivery({ runs: 0, wickets: 0, legalBalls: 0 }, { runsBat: 4, extraRuns: 1, legal: false, wicket: false });
    expect(after).toMatchObject({ runs: 5, legalBalls: 0, overs: "0.0" });
  });

  it("a wicket is a legal ball with no runs", () => {
    const after = applyDelivery({ runs: 20, wickets: 2, legalBalls: 11 }, { runsBat: 0, extraRuns: 0, legal: true, wicket: true });
    expect(after).toMatchObject({ runs: 20, wickets: 3, legalBalls: 12, overs: "2.0" });
  });
});

describe("runRate", () => {
  it("is runs per over, and 0 before the first legal ball", () => {
    expect(runRate(0, 0)).toBe(0);
    expect(runRate(12, 6)).toBe(12);
    expect(runRate(15, 12)).toBe(7.5);
    expect(runRate(7, 4)).toBe(10.5);
    expect(runRate(13, 5)).toBe(15.6);
  });
});

describe("prediction buckets", () => {
  it("puts over runs in the right bucket", () => {
    expect([0, 5, 6, 10, 11, 30].map(bucketFor)).toEqual(["0-5", "0-5", "6-10", "6-10", "11+", "11+"]);
  });

  it("only accepts the three bucket names", () => {
    expect(isBucket("0-5")).toBe(true);
    expect(isBucket("6-10")).toBe(true);
    expect(isBucket("11+")).toBe(true);
    expect(isBucket("7-9")).toBe(false);
    expect(isBucket(undefined)).toBe(false);
  });

  it("scores 10 for the right bucket, 3 for the next one, 0 otherwise", () => {
    expect(scorePrediction("6-10", 8)).toBe(10);
    expect(scorePrediction("0-5", 8)).toBe(3);
    expect(scorePrediction("11+", 8)).toBe(3);
    expect(scorePrediction("0-5", 14)).toBe(0);
    expect(scorePrediction("11+", 2)).toBe(0);
  });
});
