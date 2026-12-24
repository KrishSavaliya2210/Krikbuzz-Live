import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import WebSocket from "ws";
import app from "../../src/app.js";
import { initAuth } from "../../src/auth/auth.service.js";
import { insertBall, type BallRecord } from "../../src/matches/matches.dao.js";
import { initMatches } from "../../src/matches/matches.service.js";
import { initPredictions, scoreFinishedOver } from "../../src/predictions/predictions.service.js";
import { applyDelivery, bucketFor, scorePrediction } from "../../src/scoring/scoreboard.js";
import { bowlOne } from "../../src/sim/simulator.js";
import { attachWebSocket, closeWebSocket } from "../../src/ws/hub.js";
import { connectTestDb } from "../testDb.js";

let server: Server;
let port: number;
const tokens: Record<string, string> = {};

// Saves one ball by hand (like the simulator does), so we control exactly how many runs each over has.
let seq = 0;
let totals = { runs: 0, wickets: 0, legalBalls: 0 };
async function play(runsBat: number, wide = false) {
  const legal = !wide;
  const over = Math.floor(totals.legalBalls / 6);
  const after = applyDelivery(totals, { runsBat, extraRuns: wide ? 1 : 0, legal, wicket: false });
  totals = after;

  const ball: BallRecord = {
    matchId: "demo", seq: ++seq, cycle: 1, innings: 1, over, ballInOver: after.legalBalls % 6, legal,
    battingTeam: "Mumbai Mavericks", batter: "Batter", bowler: "Bowler", runsBat, extraType: wide ? "wide" : null,
    extraRuns: wide ? 1 : 0, runs: runsBat + (wide ? 1 : 0), wicket: false, wicketKind: null,
    totalRuns: after.runs, totalWickets: 0, legalBalls: after.legalBalls, overs: after.overs, runRate: after.runRate,
    inningsEnd: false, commentary: null, emittedAt: Date.now(),
  };
  await insertBall(ball);
  await scoreFinishedOver(ball); // the simulator does this after every ball
  return ball;
}

const predict = (who: string | null, body: object) => {
  const req = request(app).post("/api/matches/demo/predictions");
  return (who ? req.set("Authorization", `Bearer ${tokens[who]}`) : req).send(body);
};
const mine = (who: string) => request(app).get("/api/matches/demo/predictions/mine").set("Authorization", `Bearer ${tokens[who]}`);
const leaderboard = async () => (await request(app).get("/api/matches/demo/leaderboard")).body.leaderboard;

beforeAll(async () => {
  await connectTestDb("predictions");
  await initAuth();
  await initMatches();
  await initPredictions();

  for (const name of ["Asha", "Bala", "Chetan", "Dev", "Esha"]) {
    const res = await request(app).post("/api/auth/signup").send({ email: `${name}@test.com`, password: "secret1", name });
    tokens[name] = res.body.token;
  }

  server = createServer(app);
  attachWebSocket(server);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  port = (server.address() as AddressInfo).port;
});

afterAll(async () => {
  closeWebSocket();
  await new Promise((resolve) => server.close(resolve));
});

describe("placing a prediction", () => {
  it("needs a login (401) and valid input (400)", async () => {
    expect((await predict(null, { innings: 1, over: 0, bucket: "0-5" })).status).toBe(401);
    expect((await predict("Asha", { innings: 1, over: 0, bucket: "7-9" })).status).toBe(400);
    expect((await predict("Asha", { innings: 3, over: 0, bucket: "0-5" })).status).toBe(400);
    expect((await predict("Asha", { innings: 1, over: -1, bucket: "0-5" })).status).toBe(400);
    expect((await predict("Asha", { innings: 1, over: 5, bucket: "0-5" })).status).toBe(400); // an innings has overs 0 to 4
    expect((await predict("Asha", {})).status).toBe(400);
  });

  it("saves a prediction for an over that has not started", async () => {
    const res = await predict("Asha", { innings: 1, over: 0, bucket: "6-10" });
    expect(res.status).toBe(201);
    expect(res.body.prediction).toMatchObject({ innings: 1, over: 0, bucket: "6-10", points: null });
    expect((await predict("Bala", { innings: 1, over: 0, bucket: "0-5" })).status).toBe(201);
    expect((await predict("Chetan", { innings: 1, over: 0, bucket: "11+" })).status).toBe(201);
    expect((await predict("Asha", { innings: 1, over: 1, bucket: "0-5" })).status).toBe(201); // a later over is fine too
  });

  it("allows only one prediction per fan per over (409)", async () => {
    const again = await predict("Asha", { innings: 1, over: 0, bucket: "11+" });
    expect(again.status).toBe(409);
    expect(again.body.error).toMatch(/already predicted/);
  });

  it("cannot predict the other innings yet (409)", async () => {
    expect((await predict("Dev", { innings: 2, over: 0, bucket: "0-5" })).status).toBe(409);
  });
});

describe("locking and scoring", () => {
  it("an over is locked as soon as its first ball is bowled", async () => {
    await play(1); // first ball of over 0
    const late = await predict("Dev", { innings: 1, over: 0, bucket: "0-5" });
    expect(late.status).toBe(409);
    expect(late.body.error).toMatch(/closed/);

    expect((await predict("Dev", { innings: 1, over: 1, bucket: "0-5" })).status).toBe(201); // the next over is still open
  });

  it("gives no points while the over is still being bowled", async () => {
    await play(0, true); // a wide: 1 extra run, not a legal ball
    await play(4);
    expect((await mine("Asha")).body.predictions.find((p: { over: number }) => p.over === 0).points).toBeNull();
  });

  it("scores after the over: 10 for the right bucket, 3 for the next one, 0 otherwise", async () => {
    // Over 0 so far: 1 + wide(1) + 4 = 6 runs from 2 legal balls. Add 6, 2, 0, 0 => 14 runs, 6 legal balls.
    await play(6);
    await play(2);
    await play(0);
    await play(0);

    expect(bucketFor(14)).toBe("11+");
    const points = async (who: string) => (await mine(who)).body.predictions.find((p: { over: number }) => p.over === 0).points;
    expect(await points("Chetan")).toBe(10); // predicted 11+
    expect(await points("Asha")).toBe(3); // predicted 6-10, the bucket next to 11+
    expect(await points("Bala")).toBe(0); // predicted 0-5
  });

  it("never scores the same over twice", async () => {
    const last = (await request(app).get("/api/matches/demo/balls?since=0")).body.balls.at(-1);
    await scoreFinishedOver(last);
    await scoreFinishedOver(last);
    const asha = (await mine("Asha")).body.predictions.find((p: { over: number }) => p.over === 0);
    expect(asha.points).toBe(3);
  });

  it("an over that is not finished is left alone", async () => {
    const over1 = (await mine("Asha")).body.predictions.find((p: { over: number }) => p.over === 1);
    expect(over1.points).toBeNull();
  });
});

describe("leaderboard", () => {
  it("ranks fans by points", async () => {
    const board = await leaderboard();
    expect(board.slice(0, 3).map((r: { name: string; points: number }) => [r.name, r.points])).toEqual([
      ["Chetan", 10],
      ["Asha", 3],
      ["Bala", 0],
    ]);
    expect(board[0]).toMatchObject({ rank: 1, predictions: 1, correct: 1 });
    expect(board.map((r: { name: string }) => r.name)).toContain("Dev"); // Dev has predicted, with 0 points so far
  });

  it("updates when a later over finishes, and every connected fan is told", async () => {
    const socket = new WebSocket(`ws://localhost:${port}/ws?matchId=demo`);
    const messages: { type: string; leaderboard?: { name: string; points: number }[] }[] = [];
    socket.on("message", (data) => messages.push(JSON.parse(data.toString())));
    await new Promise((resolve) => socket.on("open", resolve));
    while (!messages.some((m) => m.type === "synced")) await new Promise((r) => setTimeout(r, 10));

    // Over 1 (Asha predicted 0-5, Dev predicted 0-5): bowl 1, 0, 2, 0, 1, 0 = 4 runs.
    for (const runs of [1, 0, 2, 0, 1, 0]) await play(runs);

    while (!messages.some((m) => m.type === "leaderboard")) await new Promise((r) => setTimeout(r, 10));
    const pushed = messages.find((m) => m.type === "leaderboard")!.leaderboard!;
    expect(pushed[0]).toMatchObject({ name: "Asha", points: 13 }); // 3 + 10

    const board = await leaderboard();
    expect(board[0]).toMatchObject({ rank: 1, name: "Asha", points: 13 });
    expect(board.find((r: { name: string }) => r.name === "Dev").points).toBe(10);
    socket.close();
  });
});

describe("with the real simulator", () => {
  it("scores a prediction when the over finishes", async () => {
    // Over 2 is the next open over. Predict it, then let the simulator bowl it.
    expect((await predict("Esha", { innings: 1, over: 2, bucket: "0-5" })).status).toBe(201);

    let ball;
    do {
      ball = await bowlOne();
    } while (!(ball.over === 2 && ((ball.legal && ball.legalBalls % 6 === 0) || ball.inningsEnd)));

    const balls = (await request(app).get("/api/matches/demo/balls?since=0")).body.balls;
    const overRuns = balls.filter((b: BallRecord) => b.cycle === 1 && b.innings === 1 && b.over === 2).reduce((sum: number, b: BallRecord) => sum + b.runs, 0);

    const prediction = (await mine("Esha")).body.predictions.find((p: { over: number }) => p.over === 2);
    expect(prediction.points).toBe(scorePrediction("0-5", overRuns));
  });
});
