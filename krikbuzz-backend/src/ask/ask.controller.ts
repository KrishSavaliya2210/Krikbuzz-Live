import type { Request, Response } from "express";
import { HttpError } from "../lib/errors.js";
import { makeRateLimiter } from "../lib/rateLimit.js";
import * as askService from "./ask.service.js";

// The AI costs money, so each visitor may ask 20 questions a minute.
const askLimiter = makeRateLimiter("ask", 20, 60_000);

// POST /api/matches/:id/ask   body: { question }   -> { answer }
export async function ask(req: Request, res: Response) {
  const question = typeof req.body?.question === "string" ? req.body.question.trim() : "";
  if (question.length < 1 || question.length > 300) throw new HttpError(400, "question must be between 1 and 300 characters");

  const key = res.locals.user?.id ?? req.ip ?? "anonymous";
  const { limited, secondsToWait } = await askLimiter.hit(key);
  if (limited) throw new HttpError(429, "Too many questions, slow down", { "Retry-After": String(secondsToWait) });

  res.json(await askService.askMatch(req.params.id as string, question));
}

// GET /api/matches/:id/summary?innings=1   -> the AI summary of a finished innings with 3 highlights
export async function summary(req: Request, res: Response) {
  const raw = req.query.innings;
  const innings = raw === undefined ? undefined : Number(raw);
  if (innings !== undefined && innings !== 1 && innings !== 2) throw new HttpError(400, "innings must be 1 or 2");

  res.json(await askService.getInningsSummary(req.params.id as string, innings));
}
