import { describe, expect, it } from "vitest";
import { applyBall, applyCommentary, ballBadge, findOpenOver, reconnectDelay } from "../src/modules/match/lib/match";
import type { Ball, MatchDetails } from "../src/modules/match/types/match.types";

const ball = (over: Partial<Ball>): Ball => ({
  matchId: "demo", seq: 1, cycle: 1, innings: 1, over: 0, ballInOver: 1, legal: true, battingTeam: "Mumbai Mavericks",
  batter: "Arjun Rane", bowler: "Varun Sood", runsBat: 0, extraType: null, extraRuns: 0, runs: 0, wicket: false, wicketKind: null,
  totalRuns: 0, totalWickets: 0, legalBalls: 1, overs: "0.1", runRate: 0, inningsEnd: false, commentary: null, ...over,
});

const empty: MatchDetails = {
  match: { id: "demo", title: "A vs B", teams: ["A", "B"], oversPerInnings: 5 },
  score: { cycle: 1, innings: 1, battingTeam: null, runs: 0, wickets: 0, legalBalls: 0, overs: "0.0", runRate: 0, inningsEnd: false, lastSeq: 0, oversPerInnings: 5, innings1: null, target: null },
  lastSeq: 0,
  recent: [],
};

describe("applyBall", () => {
  it("updates the scoreboard and the feed from a live ball", () => {
    const { data, refetch } = applyBall(empty, ball({ seq: 1, runsBat: 4, runs: 4, totalRuns: 4, overs: "0.1", runRate: 24 }));
    expect(data.score).toMatchObject({ runs: 4, wickets: 0, overs: "0.1", runRate: 24, lastSeq: 1, battingTeam: "Mumbai Mavericks" });
    expect(data.recent.map((b) => b.seq)).toEqual([1]);
    expect(refetch).toBe(false);
  });

  it("ignores a ball it already has", () => {
    const first = applyBall(empty, ball({ seq: 1 })).data;
    const again = applyBall(first, ball({ seq: 1, totalRuns: 99 }));
    expect(again.data).toBe(first);
  });

  it("asks for a refetch when the innings changes (the target needs the first innings)", () => {
    const first = applyBall(empty, ball({ seq: 1 })).data;
    expect(applyBall(first, ball({ seq: 2, innings: 2 })).refetch).toBe(true);
  });

  it("keeps only the latest 60 balls, in order", () => {
    let data = empty;
    for (let seq = 1; seq <= 70; seq++) data = applyBall(data, ball({ seq })).data;
    expect(data.recent).toHaveLength(60);
    expect(data.recent[0].seq).toBe(11);
    expect(data.recent.at(-1)!.seq).toBe(70);
  });
});

describe("applyCommentary", () => {
  it("puts the line on the right ball", () => {
    const data = applyBall(applyBall(empty, ball({ seq: 1 })).data, ball({ seq: 2 })).data;
    const updated = applyCommentary(data, 2, "What a shot!");
    expect(updated.recent.map((b) => b.commentary)).toEqual([null, "What a shot!"]);
  });
});

describe("findOpenOver", () => {
  it("is over 0 of innings 1 before any ball", () => {
    expect(findOpenOver(empty.score, undefined)).toEqual({ innings: 1, over: 0 });
  });
  it("is the next over, because the current one is locked", () => {
    expect(findOpenOver(empty.score, ball({ innings: 1, over: 2 }))).toEqual({ innings: 1, over: 3 });
  });
  it("moves to innings 2 when innings 1 ends, and back to innings 1 when innings 2 ends", () => {
    expect(findOpenOver(empty.score, ball({ innings: 1, over: 4, inningsEnd: true }))).toEqual({ innings: 2, over: 0 });
    expect(findOpenOver(empty.score, ball({ innings: 2, over: 4, inningsEnd: true }))).toEqual({ innings: 1, over: 0 });
  });
});

describe("ballBadge", () => {
  it("labels every kind of ball", () => {
    expect(ballBadge(ball({ wicket: true })).kind).toBe("wicket");
    expect(ballBadge(ball({ runsBat: 6, runs: 6 })).text).toBe("6");
    expect(ballBadge(ball({ runsBat: 4, runs: 4 })).kind).toBe("four");
    expect(ballBadge(ball({ extraType: "wide", extraRuns: 1, runs: 1 })).text).toBe("Wd");
    expect(ballBadge(ball({ extraType: "noball", extraRuns: 1, runs: 1 })).text).toBe("Nb");
    expect(ballBadge(ball({})).text).toBe("•");
    expect(ballBadge(ball({ runsBat: 2, runs: 2 })).text).toBe("2");
  });
});

describe("reconnectDelay", () => {
  it("grows with each failed try, never passes 15 seconds, and is spread by jitter", () => {
    expect(reconnectDelay(0, () => 1)).toBe(500);
    expect(reconnectDelay(3, () => 1)).toBe(4000);
    expect(reconnectDelay(20, () => 1)).toBe(15000);
    expect(reconnectDelay(3, () => 0)).toBe(2000); // half, so a crowd does not all return at once
  });
});
