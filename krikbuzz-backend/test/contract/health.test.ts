import request from "supertest";
import { describe, expect, it } from "vitest";
import app from "../../src/app.js";

describe("GET /api/health", () => {
  it("returns { status: 'ok' }", async () => {
    const res = await request(app).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok" });
  });

  it("GET /api/time returns the server clock", async () => {
    const before = Date.now();
    const res = await request(app).get("/api/time");
    expect(res.status).toBe(200);
    expect(res.body.now).toBeGreaterThanOrEqual(before);
  });

  it("returns a JSON 404 for an unknown /api URL", async () => {
    const res = await request(app).get("/api/nope");
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: "Not found" });
  });
});
