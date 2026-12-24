import request from "supertest";
import type { Db } from "mongodb";
import { beforeAll, describe, expect, it } from "vitest";
import app from "../../src/app.js";
import { initMatches } from "../../src/matches/matches.service.js";
import { applyDelivery } from "../../src/scoring/scoreboard.js";
import { connectTestDb } from "../testDb.js";

let db: Db;

type Delivery = { runsBat?: number; extra?: "wide" | "noball"; wicket?: boolean };

// Builds ball records for one innings, with running totals worked out by applyDelivery.
function makeBalls(deliveries: Delivery[], innings: number, firstSeq: number, inningsEnds: boolean) {
  let totals = { runs: 0, wickets: 0, legalBalls: 0 };

  return deliveries.map((d, i) => {
    const runsBat = d.runsBat ?? 0;
    const extraRuns = d.extra ? 1 : 0;
    const legal = !d.extra;
    const wicket = d.wicket ?? false;
    const after = applyDelivery(totals, { runsBat, extraRuns, legal, wicket });
    const over = Math.floor(totals.legalBalls / 6);
    totals = after;

    return {
      matchId: "demo", seq: firstSeq + i, cycle: 1, innings, over, ballInOver: after.legalBalls % 6, legal,
      battingTeam: innings === 1 ? "Mumbai Mavericks" : "Delhi Dynamos", batter: "Batter", bowler: "Bowler",
      runsBat, extraType: d.extra ?? null, extraRuns, runs: runsBat + extraRuns, wicket, wicketKind: wicket ? "bowled" : null,
      totalRuns: after.runs, totalWickets: after.wickets, legalBalls: after.legalBalls, overs: after.overs, runRate: after.runRate,
      inningsEnd: inningsEnds && i === deliveries.length - 1, commentary: null, emittedAt: Date.now(),
    };
  });
}

// seq 1..8: 1, wide, 4, wicket, 0, no-ball, 6, 2  => 15/1 after 1.0 overs (6 legal balls). Innings ends.
const innings1 = makeBalls(
  [{ runsBat: 1 }, { extra: "wide" }, { runsBat: 4 }, { wicket: true }, { runsBat: 0 }, { extra: "noball" }, { runsBat: 6 }, { runsBat: 2 }],
  1, 1, true,
);

beforeAll(async () => {
  db = await connectTestDb("matches");
  await initMatches();
});

describe("GET /api/matches", () => {
  it("lists the demo match with an empty score before any ball", async () => {
    const res = await request(app).get("/api/matches");
    expect(res.status).toBe(200);
    const demo = res.body.matches.find((m: { id: string }) => m.id === "demo");
    expect(demo.title).toBe("Mumbai Mavericks vs Delhi Dynamos");
    expect(demo.score).toMatchObject({ runs: 0, wickets: 0, overs: "0.0", runRate: 0, lastSeq: 0 });
  });

  it("404 for an unknown match", async () => {
    expect((await request(app).get("/api/matches/nope")).status).toBe(404);
    expect((await request(app).get("/api/matches/nope/balls")).status).toBe(404);
  });
});

describe("scoreboard", () => {
  it("is correct to the ball: wides and no-balls add runs but not overs", async () => {
    await db.collection("balls").insertMany(innings1);

    const { body } = await request(app).get("/api/matches/demo");
    expect(body.score).toMatchObject({
      innings: 1, battingTeam: "Mumbai Mavericks", runs: 15, wickets: 1, legalBalls: 6,
      overs: "1.0", runRate: 15, inningsEnd: true, lastSeq: 8, target: null,
    });
    expect(body.lastSeq).toBe(8);
    expect(body.recent.map((b: { seq: number }) => b.seq)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it("each ball carries the running totals after it", async () => {
    const { body } = await request(app).get("/api/matches/demo/balls?since=0");
    const afterWide = body.balls[1];
    expect(afterWide).toMatchObject({ extraType: "wide", legal: false, totalRuns: 2, legalBalls: 1, overs: "0.1" });
  });

  it("in the second innings it shows the first innings score and the target", async () => {
    await db.collection("balls").insertMany(makeBalls([{ runsBat: 4 }], 2, 9, false));

    const { body } = await request(app).get("/api/matches/demo");
    expect(body.score).toMatchObject({ innings: 2, battingTeam: "Delhi Dynamos", runs: 4, target: 16 });
    expect(body.score.innings1).toMatchObject({ team: "Mumbai Mavericks", runs: 15, wickets: 1, overs: "1.0" });
  });
});

describe("GET /api/matches/:id/balls?since=", () => {
  it("returns only the balls after seq, oldest first", async () => {
    const res = await request(app).get("/api/matches/demo/balls?since=6");
    expect(res.status).toBe(200);
    expect(res.body.balls.map((b: { seq: number }) => b.seq)).toEqual([7, 8, 9]);
  });

  it("returns every ball when since is 0 or missing, and none past the end", async () => {
    expect((await request(app).get("/api/matches/demo/balls")).body.balls).toHaveLength(9);
    expect((await request(app).get("/api/matches/demo/balls?since=0")).body.balls).toHaveLength(9);
    expect((await request(app).get("/api/matches/demo/balls?since=9")).body.balls).toEqual([]);
  });

  it("rejects a bad since with 400", async () => {
    expect((await request(app).get("/api/matches/demo/balls?since=abc")).status).toBe(400);
    expect((await request(app).get("/api/matches/demo/balls?since=-1")).status).toBe(400);
    expect((await request(app).get("/api/matches/demo/balls?since=1.5")).status).toBe(400);
  });
});
