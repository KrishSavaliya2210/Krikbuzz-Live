import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import WebSocket from "ws";
import app from "../../src/app.js";
import { initAuth } from "../../src/auth/auth.service.js";
import { initChat } from "../../src/chat/chat.service.js";
import { config } from "../../src/config.js";
import { initMatches } from "../../src/matches/matches.service.js";
import { attachWebSocket, closeWebSocket } from "../../src/ws/hub.js";
import { connectTestDb } from "../testDb.js";

let server: Server;
let port: number;
const tokens: Record<string, string> = {};

const say = (who: string | null, text: unknown, match = "demo") => {
  const req = request(app).post(`/api/matches/${match}/chat`);
  return (who ? req.set("Authorization", `Bearer ${tokens[who]}`) : req).send({ text });
};
const history = async (limit = 50) => (await request(app).get(`/api/matches/demo/chat?limit=${limit}`)).body.messages;

beforeAll(async () => {
  config.groqKey = ""; // the tests never call the real AI
  await connectTestDb("chat");
  await initAuth();
  await initMatches();
  await initChat();

  for (const name of ["Asha", "Bala", "Chetan", "Dev"]) {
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

describe("sending a message", () => {
  it("needs a login (401), text of 1 to 280 characters (400), and a real match (404)", async () => {
    expect((await say(null, "hello")).status).toBe(401);
    expect((await say("Asha", "")).status).toBe(400);
    expect((await say("Asha", "   ")).status).toBe(400);
    expect((await say("Asha", 42)).status).toBe(400);
    expect((await say("Asha", "x".repeat(281))).status).toBe(400);
    expect((await say("Asha", "hello", "nope")).status).toBe(404);
  });

  it("saves the message and returns it with the fan's name", async () => {
    const res = await say("Asha", "  What a shot!  ");
    expect(res.status).toBe(201);
    expect(res.body.message).toMatchObject({ name: "Asha", text: "What a shot!" });
    expect(res.body.message.id).toBeTruthy();
  });

  it("GET returns the latest messages, oldest first", async () => {
    await say("Bala", "Second message");
    const messages = await history();
    expect(messages.map((m: { text: string }) => m.text)).toEqual(["What a shot!", "Second message"]);
    expect((await history(1)).map((m: { text: string }) => m.text)).toEqual(["Second message"]);
  });
});

describe("moderation", () => {
  it("blocks abuse with 422 and does not save or broadcast it", async () => {
    const before = (await history()).length;
    for (const text of ["you stupid idiot", "1d10t", "f u c k", "what a b!tch"]) {
      const res = await say("Chetan", text);
      expect(res.status).toBe(422);
      expect(res.body.error).toMatch(/blocked by moderation/);
    }
    expect((await history()).length).toBe(before);
  });

  it("lets normal banter through", async () => {
    expect((await say("Dev", "Six over long on! Class act")).status).toBe(201);
  });
});

describe("rate limit", () => {
  it("allows 5 messages in 10 seconds and answers the 6th with 429 and Retry-After", async () => {
    // Bala already sent 1 above, so use a fan with a clean slate: Asha sent 1, so send 4 more, then the 6th.
    for (let i = 2; i <= 5; i++) expect((await say("Asha", `message ${i}`)).status).toBe(201);

    const sixth = await say("Asha", "message 6");
    expect(sixth.status).toBe(429);
    expect(Number(sixth.headers["retry-after"])).toBeGreaterThan(0);
    expect(Number(sixth.headers["retry-after"])).toBeLessThanOrEqual(10);
    expect(sixth.body.error).toMatch(/5 messages/);

    expect((await history()).some((m: { text: string }) => m.text === "message 6")).toBe(false);
  });

  it("is counted for each fan separately", async () => {
    expect((await say("Bala", "I can still talk")).status).toBe(201);
  });
});

describe("live chat", () => {
  it("every fan watching the match gets the message straight away", async () => {
    const fans = Array.from({ length: 3 }, () => new WebSocket(`ws://localhost:${port}/ws?matchId=demo`));
    const received = fans.map(() => [] as { type: string; message?: { text: string; name: string } }[]);
    fans.forEach((fan, i) => fan.on("message", (data) => received[i].push(JSON.parse(data.toString()))));
    while (!received.every((messages) => messages.some((m) => m.type === "synced"))) await new Promise((r) => setTimeout(r, 10));

    await say("Dev", "Hello everyone");
    await say("Chetan", "you idiot"); // blocked: nobody should see this

    while (!received.every((messages) => messages.some((m) => m.type === "chat"))) await new Promise((r) => setTimeout(r, 10));
    await new Promise((r) => setTimeout(r, 100));

    for (const messages of received) {
      const chats = messages.filter((m) => m.type === "chat");
      expect(chats).toHaveLength(1);
      expect(chats[0].message).toMatchObject({ name: "Dev", text: "Hello everyone" });
    }
    fans.forEach((fan) => fan.close());
  });
});
