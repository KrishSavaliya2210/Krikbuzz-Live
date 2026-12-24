import { describe, expect, it } from "vitest";
import { loadScorecard, saveScorecard } from "../src/modules/match/lib/savedScorecard";
import type { Ball, MatchDetails } from "../src/modules/match/types/match.types";

const fakeStore = () => {
  const data = new Map<string, string>();
  return { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => void data.set(key, value), data };
};

const ball = (seq: number) => ({ seq } as Ball);
const details = (balls: number): MatchDetails => ({
  match: { id: "demo", title: "A vs B", teams: ["A", "B"], oversPerInnings: 5 },
  score: { cycle: 1, innings: 1, battingTeam: "A", runs: 40, wickets: 2, legalBalls: balls, overs: "3.2", runRate: 12, inningsEnd: false, lastSeq: balls, oversPerInnings: 5, innings1: null, target: null },
  lastSeq: balls,
  recent: Array.from({ length: balls }, (_, i) => ball(i + 1)),
});

describe("saved scorecard", () => {
  it("saves and loads the last scorecard with its time", () => {
    const store = fakeStore();
    saveScorecard("demo", details(5), store, 1234);
    const saved = loadScorecard("demo", store);
    expect(saved?.savedAt).toBe(1234);
    expect(saved?.data.score.runs).toBe(40);
  });

  it("keeps only the most recent balls", () => {
    const store = fakeStore();
    saveScorecard("demo", details(30), store);
    const recent = loadScorecard("demo", store)!.data.recent;
    expect(recent).toHaveLength(12);
    expect(recent.at(-1)?.seq).toBe(30);
  });

  it("does not save a match that has not started", () => {
    const store = fakeStore();
    saveScorecard("demo", details(0), store);
    expect(loadScorecard("demo", store)).toBeNull();
  });

  it("keeps each match separate", () => {
    const store = fakeStore();
    saveScorecard("demo", details(3), store);
    expect(loadScorecard("other", store)).toBeNull();
  });

  it("ignores broken or missing saved data", () => {
    const store = fakeStore();
    expect(loadScorecard("demo", store)).toBeNull();
    store.setItem("krikbuzz:scorecard:demo", "not json");
    expect(loadScorecard("demo", store)).toBeNull();
    store.setItem("krikbuzz:scorecard:demo", JSON.stringify({ savedAt: 1 }));
    expect(loadScorecard("demo", store)).toBeNull();
  });

  it("works with no storage at all", () => {
    expect(() => saveScorecard("demo", details(3), null)).not.toThrow();
    expect(loadScorecard("demo", null)).toBeNull();
  });

  it("does not crash when storage is full", () => {
    const full = { getItem: () => null, setItem: () => { throw new Error("quota"); } };
    expect(() => saveScorecard("demo", details(3), full)).not.toThrow();
  });
});
