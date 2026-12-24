import { describe, expect, it } from "vitest";
import { templateLine } from "../../src/ai/commentary.js";
import { isGrounded } from "../../src/ai/validator.js";
import type { BallRecord } from "../../src/matches/matches.dao.js";

const facts = { player: "Arjun Rane", runs: 42, ballsFaced: 28, fours: 5, sixes: 2, overs: "3.2" };

describe("isGrounded (the guard against invented facts)", () => {
  it("accepts an answer that only uses numbers and names from the facts", () => {
    expect(isGrounded("Arjun Rane has 42 runs off 28 balls, with 5 fours and 2 sixes.", facts)).toBe(true);
    expect(isGrounded("After 3.2 overs he is on 42.", facts)).toBe(true);
  });

  it("rejects a number that is not in the facts", () => {
    expect(isGrounded("Arjun Rane has 43 runs.", facts)).toBe(false);
    expect(isGrounded("Arjun Rane has 4 runs.", facts)).toBe(false); // "4" is not "42"
    expect(isGrounded("He is on a strike rate of 150.", facts)).toBe(false);
  });

  it("rejects spelled-out numbers that are not in the facts", () => {
    expect(isGrounded("Arjun Rane has scored fifty runs.", facts)).toBe(false);
    expect(isGrounded("That is a century.", facts)).toBe(true); // not a number word we block
  });

  it("rejects a player or team name that is not in the facts", () => {
    expect(isGrounded("Arjun Rane and Virat Kohli are batting well.", facts)).toBe(false);
    expect(isGrounded("The score is 42 for Mumbai.", facts)).toBe(false);
  });

  it("allows numbers the fan wrote in the question", () => {
    expect(isGrounded("Over 7 has not been bowled.", {}, "what happened in over 7?")).toBe(true);
  });
});

describe("templateLine", () => {
  const base = {
    matchId: "demo", seq: 1, cycle: 1, innings: 1, over: 0, ballInOver: 1, legal: true, battingTeam: "Mumbai Mavericks",
    batter: "Arjun Rane", bowler: "Varun Sood", runsBat: 0, extraType: null, extraRuns: 0, runs: 0, wicket: false,
    wicketKind: null, totalRuns: 0, totalWickets: 0, legalBalls: 1, overs: "0.1", runRate: 0, inningsEnd: false,
    commentary: null, emittedAt: 0,
  } as BallRecord;

  it("has a line for every kind of ball", () => {
    expect(templateLine({ ...base, runsBat: 6, runs: 6, totalRuns: 6 })).toMatch(/SIX/);
    expect(templateLine({ ...base, runsBat: 4, runs: 4, totalRuns: 4 })).toMatch(/FOUR/);
    expect(templateLine({ ...base, wicket: true, wicketKind: "bowled", totalWickets: 1 })).toMatch(/OUT.*bowled/);
    expect(templateLine({ ...base, extraType: "wide", extraRuns: 1, runs: 1, legal: false })).toMatch(/Wide/);
    expect(templateLine({ ...base, extraType: "noball", extraRuns: 1, runs: 1, legal: false })).toMatch(/No-ball/);
    expect(templateLine(base)).toMatch(/Dot ball/);
    expect(templateLine({ ...base, runsBat: 2, runs: 2, totalRuns: 2 })).toMatch(/takes 2/);
  });
});
