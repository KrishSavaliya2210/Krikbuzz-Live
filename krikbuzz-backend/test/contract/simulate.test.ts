import request from "supertest";
import type { Db } from "mongodb";
import { beforeAll, describe, expect, it } from "vitest";
import app from "../../src/app.js";
import { initAuth, seedAdmin } from "../../src/auth/auth.service.js";
import { initMatches } from "../../src/matches/matches.service.js";
import { takeLease } from "../../src/sim/sim.dao.js";
import { bowlOne, tick } from "../../src/sim/simulator.js";
import { connectTestDb } from "../testDb.js";

let db: Db;
let adminToken: string;
let fanToken: string;

const ballCount = () => db.collection("balls").countDocuments({ matchId: "demo" });
const simulate = (token: string | null, body: object = {}) => {
  const req = request(app).post("/api/matches/demo/simulate");
  return (token ? req.set("Authorization", `Bearer ${token}`) : req).send(body);
};

beforeAll(async () => {
  db = await connectTestDb("sim");
  await initAuth();
  await initMatches();
  await seedAdmin("admin@test.com", "admin-pass-1");

  adminToken = (await request(app).post("/api/auth/login").send({ email: "admin@test.com", password: "admin-pass-1" })).body.token;
  fanToken = (await request(app).post("/api/auth/signup").send({ email: "fan@test.com", password: "secret1", name: "Fan" })).body.token;
});

describe("bowlOne", () => {
  it("saves balls with seq 1, 2, 3... and carries on from the last saved ball", async () => {
    for (let i = 0; i < 40; i++) await bowlOne();

    const balls = (await request(app).get("/api/matches/demo/balls?since=0")).body.balls;
    expect(balls.map((b: { seq: number }) => b.seq)).toEqual(Array.from({ length: 40 }, (_, i) => i + 1));
    // 40 balls is more than one 5-over innings, so the second innings has started.
    expect(balls.some((b: { innings: number }) => b.innings === 2)).toBe(true);
  }, 30_000); // 40 balls against a remote database

  it("the scoreboard matches the balls", async () => {
    const { body } = await request(app).get("/api/matches/demo");
    const last = body.recent[body.recent.length - 1];
    expect(body.score).toMatchObject({ runs: last.totalRuns, wickets: last.totalWickets, overs: last.overs, lastSeq: 40 });
  });
});

describe("leader lease", () => {
  it("only one server can hold it at a time", async () => {
    expect(await takeLease("test-lease", "server-a", 5000)).toBe(true);
    expect(await takeLease("test-lease", "server-b", 5000)).toBe(false);
    expect(await takeLease("test-lease", "server-a", 5000)).toBe(true); // the holder can renew
  });

  it("can be taken again once it has expired", async () => {
    expect(await takeLease("short-lease", "server-a", 1)).toBe(true);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(await takeLease("short-lease", "server-b", 5000)).toBe(true);
  });
});

describe("POST /api/matches/:id/simulate", () => {
  it("is admin only: anonymous 401, fan 403, admin 200", async () => {
    expect((await simulate(null)).status).toBe(401);
    expect((await simulate(fanToken)).status).toBe(403);
    expect((await simulate(adminToken, { action: "pause" })).status).toBe(200);
  });

  it("rejects an unknown action (400) and an unknown match (404)", async () => {
    expect((await simulate(adminToken, { action: "explode" })).status).toBe(400);
    const res = await request(app).post("/api/matches/nope/simulate").set("Authorization", `Bearer ${adminToken}`).send({});
    expect(res.status).toBe(404);
  });

  it("pause stops the balls, ball bowls one, resume starts again", async () => {
    await simulate(adminToken, { action: "pause" });
    const before = await ballCount();
    await tick();
    expect(await ballCount()).toBe(before); // paused: no ball

    await simulate(adminToken, { action: "ball" });
    await tick();
    expect(await ballCount()).toBe(before + 1); // one ball even though paused
    await tick();
    expect(await ballCount()).toBe(before + 1); // and no more

    await simulate(adminToken, { action: "resume" });
    await tick();
    expect(await ballCount()).toBe(before + 2);
  });

  it("reset starts a new cycle with the next ball", async () => {
    const last = (await request(app).get("/api/matches/demo")).body.score;
    await simulate(adminToken, { action: "reset" });
    const ball = await tick();
    expect(ball).toMatchObject({ cycle: last.cycle + 1, innings: 1 });
  });
});
