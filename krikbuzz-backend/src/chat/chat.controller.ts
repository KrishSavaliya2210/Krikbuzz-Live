import type { Request, Response } from "express";
import { HttpError } from "../lib/errors.js";
import * as chatService from "./chat.service.js";

// POST /api/matches/:id/chat   body: { text }   (login needed)
export async function sendMessage(req: Request, res: Response) {
  const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";

  if (text.length < 1 || text.length > 280) {
    throw new HttpError(400, "text must be between 1 and 280 characters");
  }

  const message = await chatService.sendMessage(res.locals.user, req.params.id as string, text);
  res.status(201).json({ message });
}

// GET /api/matches/:id/chat?limit=50   (the latest messages, oldest first)
export async function getMessages(req: Request, res: Response) {
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 50));
  res.json({ messages: await chatService.getMessages(req.params.id as string, limit) });
}
