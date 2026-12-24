import type { Request, Response } from "express";
import { HttpError } from "../lib/errors.js";
import { isBucket } from "../scoring/scoreboard.js";
import * as predictionsService from "./predictions.service.js";

// POST /api/matches/:id/predictions   body: { innings, over, bucket }   (login needed)
export async function placePrediction(req: Request, res: Response) {
  const { innings, over, bucket } = req.body ?? {};

  if (innings !== 1 && innings !== 2) {
    throw new HttpError(400, "innings must be 1 or 2");
  }
  if (!Number.isInteger(over) || over < 0) {
    throw new HttpError(400, "over must be a whole number, 0 or more");
  }
  if (!isBucket(bucket)) {
    throw new HttpError(400, "bucket must be 0-5, 6-10 or 11+");
  }

  const prediction = await predictionsService.placePrediction(res.locals.user, req.params.id as string, { innings, over, bucket });
  res.status(201).json({ prediction });
}

// GET /api/matches/:id/predictions/mine   (login needed)
export async function myPredictions(req: Request, res: Response) {
  res.json({ predictions: await predictionsService.getMyPredictions(res.locals.user.id, req.params.id as string) });
}

// GET /api/matches/:id/leaderboard
export async function leaderboard(req: Request, res: Response) {
  res.json({ leaderboard: await predictionsService.getLeaderboard(req.params.id as string) });
}
