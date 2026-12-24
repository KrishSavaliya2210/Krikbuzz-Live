import request from "supertest";
import type { Db } from "mongodb";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import app from "../../src/app.js";
import { addCommentary } from "../../src/ai/commentary.js";
import { config } from "../../src/config.js";
import { initMatches } from "../../src/matches/matches.service.js";
import { applyDelivery } from "../../src/scoring/scoreboard.js";
import { bowlOne } from "../../src/sim/simulator.js";
import { connectTestDb } from "../testDb.js";

let db: Db;

type Delivery = { batter: string; bowler: string; runsBat?: number; extra?: "wide" | "noball"; wicket?: boolean };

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
      battingTeam: innings === 1 ? "Mumbai Mavericks" : "Delhi Dynamos", batter: d.batter, bowler: d.bowler,
      runsBat, extraType: d.extra ?? null, extraRuns, runs: runsBat + extraRuns, wicket, wicketKind: wicket ? "bowled" : null,
      totalRuns: after.runs, totalWickets: after.wickets, legalBalls: after.legalBalls, overs: after.overs, runRate: after.runRate,
      inningsEnd: inningsEnds && i === deliveries.length - 1, commentary: null, emittedAt: Date.now(),
    };
  });
}

const A = "Arjun Rane", V = "Vikram Joshi", S = "Varun Sood", P = "Pranav Gill";
// Innings 1 (Mumbai): Arjun 4+6+1 = 11, Vikram 2 and a wicket, a wide.  Total 15/1 after 6 legal balls... see numbers below.
const innings1 = makeBalls(
  [
    { batter: A, bowler: S, runsBat: 4 }, { batter: A, bowler: S, runsBat: 6 }, { batter: A, bowler: S, extra: "wide" },
    { batter: A, bowler: S, runsBat: 1 }, { batter: V, bowler: S, runsBat: 2 }, { batter: V, bowler: S, wicket: true },
    { batter: V, bowler: P, runsBat: 0 }, { batter: V, bowler: P, runsBat: 0 },
  ],
  1, 1, true,
); // 14 runs, 1 wicket, innings over
const innings2 = makeBalls([{ batter: "Aarav Malhotra", bowler: "Nikhil Sawant", runsBat: 4 }, { batter: "Aarav Malhotra", bowler: "Nikhil Sawant", runsBat: 1 }], 2, 9, false);

const ask = (question: unknown, match = "demo") => request(app).post(`/api/matches/${match}/ask`).send({ question });

beforeAll(async () => {
  config.groqKey = ""; // never call the real AI in tests
  db = await connectTestDb("ask");
  await initMatches();
});

afterEach(() => vi.unstubAllGlobals());

describe("Ask the match: before any ball", () => {
  it("says nothing has happened yet", async () => {
    const res = await ask("What is the score?");
    expect(res.status).toBe(200);
    expect(res.body.answer).toMatch(/No ball has been bowled/);
  });
});

describe("Ask the match: answers come from the database", () => {
  beforeAll(async () => {
    await db.collection("balls").insertMany([...innings1, ...innings2]);
  });

  it("score and target in the second innings", async () => {
    const res = await ask("What's the score?");
    expect(res.body.source).toBe("data");
    // Delhi Dynamos 5/0 after 2 legal balls (0.2). Target 15, so they need 10.
    expect(res.body.answer).toContain("Delhi Dynamos are 5/0 after 0.2 overs");
    expect(res.body.answer).toContain("need 10 more");
    expect(res.body.answer).toContain("target 15");
  });

  it("top scorer", async () => {
    const res = await ask("Who is the top scorer?");
    expect(res.body.answer).toContain("Arjun Rane");
    expect(res.body.answer).toContain("11 runs off 3 balls"); // the wide is not faced by the batter
  });

  it("a named player, by first name", async () => {
    const res = await ask("How many runs has Arjun scored?");
    expect(res.body.answer).toMatch(/Arjun Rane has scored 11 runs/);
    expect(res.body.answer).toMatch(/1 four, 1 six\)/);
  });

  it("best bowler", async () => {
    const res = await ask("Who is the best bowler?");
    expect(res.body.answer).toContain("Varun Sood");
    expect(res.body.answer).toContain("1 wicket for");
  });

  it("wickets, extras, boundaries, run rate, last ball", async () => {
    expect((await ask("how many wickets have fallen")).body.answer).toMatch(/lost 0 wickets/); // second innings team
    expect((await ask("any extras?")).body.answer).toMatch(/0 wides and 0 no-balls/);
    expect((await ask("how many fours and sixes")).body.answer).toMatch(/1 four and 0 sixes/);
    expect((await ask("what is the run rate")).body.answer).toMatch(/run rate is 15/);
    expect((await ask("what happened on the last ball")).body.answer).toMatch(/Nikhil Sawant to Aarav Malhotra: 1 run\./);
  });

  it("refuses questions the data cannot answer", async () => {
    for (const question of ["What's the weather in Mumbai?", "Who will win this match?", "What is the capital of France?", "Is Kohli better than Rane?", "tell me a joke"]) {
      const res = await ask(question);
      expect(res.status).toBe(200);
      expect(res.body.source).toBe("refused");
      expect(res.body.answer).toMatch(/I don't have that information/);
    }
  });

  it("validates input and the match", async () => {
    expect((await ask("")).status).toBe(400);
    expect((await ask(5)).status).toBe(400);
    expect((await ask("x".repeat(301))).status).toBe(400);
    expect((await ask("score?", "nope")).status).toBe(404);
  });
});

describe("the AI can reword but never invent", () => {
  const fakeAi = (content: string) =>
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({ choices: [{ message: { content } }] }) })));

  it("uses the AI wording when it only repeats the facts", async () => {
    config.groqKey = "test";
    try {
      fakeAi("Delhi Dynamos are 5/0 after 0.2 overs and need 10 more.");
      const res = await ask("What's the score?");
      expect(res.body).toEqual({ answer: "Delhi Dynamos are 5/0 after 0.2 overs and need 10 more.", source: "ai" });
    } finally {
      config.groqKey = "";
    }
  });

  it("throws away an AI answer with a made-up number and uses the data answer", async () => {
    config.groqKey = "test";
    try {
      fakeAi("Delhi Dynamos are 87/0 after 0.2 overs and need 10 more.");
      const res = await ask("What's the score?");
      expect(res.body.source).toBe("data");
      expect(res.body.answer).not.toContain("87");
    } finally {
      config.groqKey = "";
    }
  });

  it("throws away an AI answer with a made-up player", async () => {
    config.groqKey = "test";
    try {
      fakeAi("Virat Kohli is the top scorer with 11 runs.");
      const res = await ask("Who is the top scorer?");
      expect(res.body.source).toBe("data");
      expect(res.body.answer).toContain("Arjun Rane");
    } finally {
      config.groqKey = "";
    }
  });

  it("still answers when the AI is down", async () => {
    config.groqKey = "test";
    try {
      vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("down"); }));
      const res = await ask("What's the score?");
      expect(res.body.source).toBe("data");
    } finally {
      config.groqKey = "";
    }
  });
});

describe("GET /summary (innings summary with 3 highlights)", () => {
  it("summarises the finished innings with exactly 3 highlights, all from the data", async () => {
    const res = await request(app).get("/api/matches/demo/summary");
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ innings: 1, team: "Mumbai Mavericks", runs: 14, wickets: 1, source: "data" });
    expect(res.body.summary).toContain("14/1");
    expect(res.body.highlights).toHaveLength(3);
    expect(res.body.highlights[0]).toContain("Arjun Rane top-scored with 11");
  });

  it("409 for an innings that is not finished, 400 for a bad number, 404 for an unknown match", async () => {
    expect((await request(app).get("/api/matches/demo/summary?innings=2")).status).toBe(409);
    expect((await request(app).get("/api/matches/demo/summary?innings=3")).status).toBe(400);
    expect((await request(app).get("/api/matches/nope/summary")).status).toBe(404);
  });
});

describe("per-ball commentary", () => {
  it("is saved on the ball after it is bowled, and shows up in the balls list", async () => {
    await db.collection("balls").deleteMany({});
    await db.collection("matches").updateOne({ _id: "demo" as never }, { $set: { sim: { paused: true, pending: 0, reset: false } } });
    const ball = await bowlOne();

    let saved = null;
    for (let i = 0; i < 50 && !saved; i++) {
      await new Promise((resolve) => setTimeout(resolve, 20));
      saved = (await request(app).get("/api/matches/demo/balls?since=0")).body.balls[0].commentary;
    }
    expect(saved).toBeTruthy();
    expect(typeof saved).toBe("string");
    expect(ball.seq).toBe(1);
  });

  it("never holds back the ball, even if the AI hangs", async () => {
    config.groqKey = "test";
    try {
      vi.stubGlobal("fetch", vi.fn((_url: string, init: { signal: AbortSignal }) =>
        new Promise((_resolve, reject) => init.signal.addEventListener("abort", () => reject(new Error("aborted")))),
      ));
      const started = Date.now();
      await bowlOne(); // does not wait for commentary
      expect(Date.now() - started).toBeLessThan(1000);
    } finally {
      config.groqKey = "";
    }
  });

  it("falls back to the template line when the AI invents something", async () => {
    config.groqKey = "test";
    try {
      vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({ choices: [{ message: { content: "Kohli hits 99!" } }] }) })));
      const ball = (await request(app).get("/api/matches/demo/balls?since=0")).body.balls[0];
      await addCommentary({ ...ball, commentary: null });
      const after = (await request(app).get("/api/matches/demo/balls?since=0")).body.balls[0];
      expect(after.commentary).not.toContain("Kohli");
    } finally {
      config.groqKey = "";
    }
  });
});
