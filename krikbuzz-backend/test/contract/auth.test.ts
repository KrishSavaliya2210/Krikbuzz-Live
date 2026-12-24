import express from "express";
import request from "supertest";
import type { Db } from "mongodb";
import { beforeAll, describe, expect, it } from "vitest";
import app from "../../src/app.js";
import { requireAdmin, requireLogin } from "../../src/middleware/auth.js";
import { initAuth, seedAdmin } from "../../src/auth/auth.service.js";
import { connectTestDb } from "../testDb.js";

let db: Db;

beforeAll(async () => {
  db = await connectTestDb("auth");
  await initAuth();
  await seedAdmin("admin@test.com", "admin-pass-1");
});

const signup = (body: object) => request(app).post("/api/auth/signup").send(body);
const login = (body: object) => request(app).post("/api/auth/login").send(body);

describe("signup", () => {
  it("creates a fan and returns { token, user }", async () => {
    const res = await signup({ email: "Asha@Test.com", password: "secret1", name: "Asha" });
    expect(res.status).toBe(201);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user).toMatchObject({ email: "asha@test.com", name: "Asha", role: "fan" });
  });

  it("ignores a role sent by the user (never an admin)", async () => {
    const res = await signup({ email: "sneaky@test.com", password: "secret1", name: "Sneaky", role: "admin" });
    expect(res.body.user.role).toBe("fan");
  });

  it("stores a hashed password", async () => {
    const saved = await db.collection("users").findOne({ email: "asha@test.com" });
    expect(saved?.passwordHash).not.toBe("secret1");
  });

  it("rejects a duplicate email (409)", async () => {
    const res = await signup({ email: "asha@test.com", password: "secret1", name: "Again" });
    expect(res.status).toBe(409);
  });

  it("rejects bad input (400)", async () => {
    expect((await signup({ email: "not-an-email", password: "secret1", name: "X" })).status).toBe(400);
    expect((await signup({ email: "a@b.com", password: "123", name: "X" })).status).toBe(400);
    expect((await signup({ email: "a@b.com", password: "secret1", name: "" })).status).toBe(400);
  });
});

describe("login", () => {
  it("returns { token, user } for the right password", async () => {
    const res = await login({ email: "asha@test.com", password: "secret1" });
    expect(res.status).toBe(200);
    expect(res.body.token).toBeTruthy();
    expect(res.body.user.email).toBe("asha@test.com");
  });

  it("returns 401 for a wrong password or unknown email", async () => {
    expect((await login({ email: "asha@test.com", password: "wrong-password" })).status).toBe(401);
    expect((await login({ email: "nobody@test.com", password: "secret1" })).status).toBe(401);
  });

  it("the seeded admin can log in with the admin role", async () => {
    const res = await login({ email: "admin@test.com", password: "admin-pass-1" });
    expect(res.body.user.role).toBe("admin");
  });
});

describe("GET /api/auth/me", () => {
  it("returns the user for a valid token and 401 otherwise", async () => {
    const { token } = (await login({ email: "asha@test.com", password: "secret1" })).body;

    const ok = await request(app).get("/api/auth/me").set("Authorization", `Bearer ${token}`);
    expect(ok.status).toBe(200);
    expect(ok.body.user.role).toBe("fan");

    expect((await request(app).get("/api/auth/me")).status).toBe(401);
    expect((await request(app).get("/api/auth/me").set("Authorization", "Bearer fake")).status).toBe(401);
  });
});

describe("roles", () => {
  // A tiny app with one admin-only route (the real admin route comes in a later phase).
  const adminApp = express();
  adminApp.get("/admin-only", requireLogin, requireAdmin, (_req, res) => {
    res.json({ ok: true });
  });
  adminApp.use((error: { status: number }, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    res.status(error.status).json({});
  });

  it("anonymous gets 401, a fan gets 403, an admin gets 200", async () => {
    const fan = (await login({ email: "asha@test.com", password: "secret1" })).body.token;
    const admin = (await login({ email: "admin@test.com", password: "admin-pass-1" })).body.token;

    expect((await request(adminApp).get("/admin-only")).status).toBe(401);
    expect((await request(adminApp).get("/admin-only").set("Authorization", "Bearer fake")).status).toBe(401);
    expect((await request(adminApp).get("/admin-only").set("Authorization", `Bearer ${fan}`)).status).toBe(403);
    expect((await request(adminApp).get("/admin-only").set("Authorization", `Bearer ${admin}`)).status).toBe(200);
  });
});
