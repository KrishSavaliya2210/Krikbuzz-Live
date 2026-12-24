import type { Request, Response } from "express";
import { HttpError } from "../lib/errors.js";
import * as matchesService from "./matches.service.js";
import type { SimAction } from "./matches.service.js";

// GET /api/matches
export async function listMatches(_req: Request, res: Response) {
  res.json({ matches: await matchesService.listMatches() });
}

// GET /api/matches/:id
export async function getMatch(req: Request, res: Response) {
  res.json(await matchesService.getMatchDetails(req.params.id as string));
}

// GET /api/matches/:id/balls?since=<seq>
export async function getBalls(req: Request, res: Response) {
  const since = req.query.since === undefined ? 0 : Number(req.query.since);

  if (!Number.isInteger(since) || since < 0) {
    throw new HttpError(400, "since must be a whole number, 0 or more");
  }

  res.json({ balls: await matchesService.getBallsAfter(req.params.id as string, since) });
}

// POST /api/matches/:id/simulate   body: { "action": "ball" | "pause" | "resume" | "reset" }  (admin only)
export async function simulate(req: Request, res: Response) {
  const action = req.body?.action ?? "ball";

  if (!["ball", "pause", "resume", "reset"].includes(action)) {
    throw new HttpError(400, "action must be ball, pause, resume or reset");
  }

  await matchesService.simulate(req.params.id as string, action as SimAction);
  res.json({ ok: true, action });
}
