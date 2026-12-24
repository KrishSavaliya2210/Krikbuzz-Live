import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import WebSocket from "ws";
import app from "../../src/app.js";
import { initMatches } from "../../src/matches/matches.service.js";
import { bowlOne } from "../../src/sim/simulator.js";
import { closeWebSocket, attachWebSocket } from "../../src/ws/hub.js";
import { connectTestDb } from "../testDb.js";

let server: Server;
let port: number;

beforeAll(async () => {
  await connectTestDb("ws");
  await initMatches();
  server = createServer(app);
  attachWebSocket(server);
  await new Promise<void>((resolve) => server.listen(0, resolve));
  port = (server.address() as AddressInfo).port;
});

afterAll(async () => {
  closeWebSocket();
  await new Promise((resolve) => server.close(resolve));
});

// Opens a fan's connection and collects every message it receives.
function connect(query: string) {
  const socket = new WebSocket(`ws://localhost:${port}/ws?${query}`);
  const messages: any[] = [];
  socket.on("message", (data) => messages.push(JSON.parse(data.toString())));
  const closed = new Promise<number>((resolve) => socket.on("close", (code) => resolve(code)));
  return {
    socket,
    messages,
    closed,
    balls: () => messages.filter((m) => m.type === "ball"),
    seqs: () => messages.filter((m) => m.type === "ball").map((m) => m.seq as number),
    isSynced: () => messages.some((m) => m.type === "synced"),
  };
}

async function waitUntil(condition: () => boolean, ms = 5000) {
  const start = Date.now();
  while (!condition()) {
    if (Date.now() - start > ms) throw new Error("Timed out waiting");
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
}

describe("live balls", () => {
  it("sends every new ball as { type: 'ball', seq } with increasing seq, within a second", async () => {
    const fan = connect("matchId=demo");
    await waitUntil(() => fan.isSynced());

    for (let i = 0; i < 5; i++) await bowlOne();
    await waitUntil(() => fan.balls().length === 5);

    expect(fan.seqs()).toEqual([1, 2, 3, 4, 5]);
    for (const ball of fan.balls()) expect(Date.now() - ball.emittedAt).toBeLessThan(1000);
    expect(fan.balls()[0]).toMatchObject({ type: "ball", matchId: "demo", innings: 1 });
    fan.socket.close();
  });

  it("a fan who connects without 'since' gets live balls only, not the history", async () => {
    const fan = connect("matchId=demo");
    await waitUntil(() => fan.isSynced());
    expect(fan.balls()).toHaveLength(0);

    await bowlOne();
    await waitUntil(() => fan.balls().length === 1);
    expect(fan.seqs()).toEqual([6]);
    fan.socket.close();
  });

  it("every fan of the match gets every ball", async () => {
    const fans = Array.from({ length: 30 }, () => connect("matchId=demo"));
    await waitUntil(() => fans.every((f) => f.isSynced()));

    const ball = await bowlOne();
    await waitUntil(() => fans.every((f) => f.seqs().includes(ball.seq)), 1000);
    fans.forEach((f) => f.socket.close());
  });
});

describe("reconnecting", () => {
  it("sends every missed ball in order, then the live ones, with no gaps or repeats", async () => {
    const first = connect("matchId=demo");
    await waitUntil(() => first.isSynced());
    await bowlOne();
    await waitUntil(() => first.seqs().length === 1);
    const lastSeen = first.seqs()[0];
    first.socket.close(); // the fan loses network

    for (let i = 0; i < 4; i++) await bowlOne(); // 4 balls while the fan is offline

    const second = connect(`matchId=demo&since=${lastSeen}`);
    await waitUntil(() => second.isSynced());
    await bowlOne(); // and one more, live, right after reconnecting
    await waitUntil(() => second.seqs().length === 5);

    expect(second.seqs()).toEqual([lastSeen + 1, lastSeen + 2, lastSeen + 3, lastSeen + 4, lastSeen + 5]);
    second.socket.close();
  });

  it("balls that arrive WHILE the catch-up is running are not lost or doubled", async () => {
    const lastSeen = (await bowlOne()).seq;
    const fan = connect(`matchId=demo&since=${lastSeen - 3}`); // 3 balls to catch up on

    // Bowl 5 more balls straight away, while the fan is still catching up.
    const bowled = [];
    for (let i = 0; i < 5; i++) bowled.push(await bowlOne());
    const lastBall = bowled[bowled.length - 1].seq;

    await waitUntil(() => fan.seqs().includes(lastBall));
    await waitUntil(() => fan.isSynced());

    const expected = Array.from({ length: lastBall - (lastSeen - 3) }, (_, i) => lastSeen - 3 + 1 + i);
    expect(fan.seqs()).toEqual(expected);
    fan.socket.close();
  });

  it("since=0 sends the whole match so far", async () => {
    const fan = connect("matchId=demo&since=0");
    await waitUntil(() => fan.isSynced());
    expect(fan.seqs()).toEqual(Array.from({ length: fan.seqs().length }, (_, i) => i + 1));
    expect(fan.seqs().length).toBeGreaterThan(10);
    fan.socket.close();
  });

  it("a fan who is already up to date gets nothing old", async () => {
    const fan = connect("matchId=demo&since=999999");
    await waitUntil(() => fan.isSynced());
    expect(fan.balls()).toHaveLength(0);
    fan.socket.close();
  });
});

describe("bad connections", () => {
  it("closes with 4404 for an unknown match", async () => {
    expect(await connect("matchId=nope").closed).toBe(4404);
  });

  it("closes with 4400 when matchId is missing or since is bad", async () => {
    expect(await connect("since=1").closed).toBe(4400);
    expect(await connect("matchId=demo&since=abc").closed).toBe(4400);
    expect(await connect("matchId=demo&since=-5").closed).toBe(4400);
  });
});
