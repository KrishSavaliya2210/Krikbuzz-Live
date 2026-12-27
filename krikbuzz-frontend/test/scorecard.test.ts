import { describe, expect, it } from "vitest";
import { groupByOver, initials, isFinished, matchStats, matchStatus, runsPerOver, teamPanels } from "../src/modules/match/lib/scorecard";
import type { Ball, MatchDetails, Score } from "../src/modules/match/types/match.types";

const base: Score = { cycle: 1, innings: 1, battingTeam: "Mumbai Mavericks", runs: 22, wickets: 0, legalBalls: 17, overs: "2.5", runRate: 7.76, inningsEnd: false, lastSeq: 17, oversPerInnings: 5, innings1: null, target: null };
const details = (score: Partial<Score>): MatchDetails => ({
  match: { id: "demo", title: "A vs B", teams: ["Mumbai Mavericks", "Delhi Dynamos"], oversPerInnings: 5 },
  score: { ...base, ...score },
  lastSeq: 17,
  recent: [],
});
const chase = { innings: 2, battingTeam: "Delhi Dynamos", innings1: { team: "Mumbai Mavericks", runs: 50, wickets: 4, overs: "5.0" }, target: 51 };

describe("team panels and status", () => {
  it("first innings: the batting team shows its score, the other has not batted", () => {
    const [a, b] = teamPanels(details({}));
    expect(a).toMatchObject({ state: "batting", runs: 22, wickets: 0, overs: "2.5" });
    expect(b.state).toBe("waiting");
    expect(matchStatus(details({}))).toBe("Mumbai Mavericks are batting first");
  });

  it("second innings: both teams show a score and the chase is described", () => {
    const d = details({ ...chase, runs: 20, wickets: 1, legalBalls: 12, overs: "2.0" });
    const [a, b] = teamPanels(d);
    expect(a).toMatchObject({ state: "done", runs: 50, wickets: 4 });
    expect(b).toMatchObject({ state: "batting", runs: 20 });
    expect(matchStatus(d)).toBe("Delhi Dynamos need 31 runs from 18 balls");
  });

  it("says who won, by wickets or by runs, and a tie", () => {
    const over = { ...chase, inningsEnd: true };
    expect(matchStatus(details({ ...over, runs: 52, wickets: 3, legalBalls: 25 }))).toBe("Delhi Dynamos won by 7 wickets");
    expect(matchStatus(details({ ...over, runs: 40, wickets: 6, legalBalls: 30 }))).toBe("Mumbai Mavericks won by 10 runs");
    expect(matchStatus(details({ ...over, runs: 50, wickets: 6, legalBalls: 30 }))).toBe("Match tied");
    expect(isFinished(details({ ...over, runs: 40 }))).toBe(true);
    expect(isFinished(details({}))).toBe(false);
  });

  it("uses singular words", () => {
    expect(matchStatus(details({ ...chase, runs: 50, wickets: 2, legalBalls: 29 }))).toBe("Delhi Dynamos need 1 run from 1 ball");
  });

  it("waits for the first ball", () => {
    expect(matchStatus(details({ lastSeq: 0, battingTeam: null }))).toBe("Waiting for the first ball");
    expect(teamPanels(details({ lastSeq: 0, battingTeam: null })).every((p) => p.state === "waiting")).toBe(true);
    expect(matchStats(details({ lastSeq: 0 }))).toEqual([]);
  });
});

describe("match stats", () => {
  it("first innings shows pace, projection, wickets in hand and balls left", () => {
    const stats = Object.fromEntries(matchStats(details({ runs: 30, wickets: 2, legalBalls: 12, runRate: 15 })).map((s) => [s.label, s.value]));
    expect(stats["Runs per over"]).toBe("15.00");
    expect(stats["Score at this pace"]).toBe("75");
    expect(stats["Wickets in hand"]).toBe("8");
    expect(stats["Balls left"]).toBe("18");
  });

  it("a chase shows the target and the rate needed", () => {
    const stats = Object.fromEntries(matchStats(details({ ...chase, runs: 20, wickets: 1, legalBalls: 12, runRate: 10 })).map((s) => [s.label, s.value]));
    expect(stats["Target"]).toBe("51");
    expect(stats["Runs needed per over"]).toBe("10.33"); // 31 runs from 18 balls
    expect(stats["Wickets in hand"]).toBe("9");
  });

  it("shows a dash when the chase is already decided", () => {
    const stats = matchStats(details({ ...chase, runs: 60, wickets: 1, legalBalls: 12 }));
    expect(stats.find((s) => s.label === "Runs needed per over")?.value).toBe("–");
  });
});

describe("groupByOver", () => {
  const b = (seq: number, over: number, runs = 1, wicket = false) => ({ seq, cycle: 1, innings: 1, over, runs, wicket } as Ball);
  it("groups by over, newest first, and adds up runs and wickets", () => {
    const groups = groupByOver([b(1, 0, 4), b(2, 0, 0, true), b(3, 1, 6)]);
    expect(groups.map((g) => g.over)).toEqual([1, 0]);
    expect(groups[1]).toMatchObject({ runs: 4, wickets: 1 });
    expect(groups[1].balls.map((x) => x.seq)).toEqual([2, 1]);
  });
  it("keeps two innings apart even when the over number repeats", () => {
    const groups = groupByOver([{ ...b(1, 0), innings: 1 }, { ...b(2, 0), innings: 2 }]);
    expect(groups).toHaveLength(2);
  });
});

describe("initials", () => {
  it("makes crest initials", () => {
    expect(initials("Mumbai Mavericks")).toBe("MM");
    expect(initials("Delhi")).toBe("D");
  });
});

describe("target reached", () => {
  it("counts the match as finished as soon as the chasing team passes the target", () => {
    const d = details({ ...chase, runs: 51, wickets: 3, legalBalls: 20 });
    expect(isFinished(d)).toBe(true);
    expect(teamPanels(d)[1].state).toBe("done");
    expect(matchStatus(d)).toBe("Delhi Dynamos won by 7 wickets");
  });
});

describe("runsPerOver", () => {
  const ball = (seq: number, team: string, over: number, ballInOver: number, runs: number, wicket = false) =>
    ({ seq, cycle: 1, battingTeam: team, over, ballInOver, runs, wicket } as Ball);
  const d = (recent: Ball[]) => ({ ...details({}), recent });

  it("adds up the runs and wickets of each over for each team", () => {
    const bars = runsPerOver(d([ball(1, "Mumbai Mavericks", 0, 1, 4), ball(2, "Mumbai Mavericks", 0, 2, 0, true), ball(3, "Mumbai Mavericks", 1, 1, 6), ball(4, "Delhi Dynamos", 0, 1, 1)]));
    expect(bars[0].runs).toEqual([4, 6, null, null, null]);
    expect(bars[0].wickets[0]).toBe(1);
    expect(bars[1].runs).toEqual([1, null, null, null, null]);
    expect(bars[0].tone).toBe(0);
    expect(bars[1].tone).toBe(1);
  });

  it("leaves out an over whose first ball is no longer in the list", () => {
    const bars = runsPerOver(d([ball(5, "Mumbai Mavericks", 0, 3, 4), ball(6, "Mumbai Mavericks", 1, 1, 2)]));
    expect(bars[0].runs).toEqual([null, 2, null, null, null]);
  });

  it("ignores balls from an earlier match", () => {
    const old = { ...ball(1, "Mumbai Mavericks", 0, 1, 6), cycle: 0 } as Ball;
    expect(runsPerOver(d([old]))[0].runs.every((value) => value === null)).toBe(true);
  });
});
