import type { NextFunction, Request, Response } from "express";
import { readToken } from "../auth/auth.service.js";
import { HttpError } from "../lib/errors.js";

// Use on routes that need a logged-in user. Reads "Authorization: Bearer <token>".
export function requireLogin(req: Request, res: Response, next: NextFunction) {
  const header = req.header("authorization") ?? "";
  const user = readToken(header.replace("Bearer ", ""));

  if (!user) throw new HttpError(401, "Please log in");

  res.locals.user = user; // routes can read this to know who is calling
  next();
}

// Use after requireLogin on routes only an admin may call.
export function requireAdmin(_req: Request, res: Response, next: NextFunction) {
  if (res.locals.user.role !== "admin") throw new HttpError(403, "Admins only");
  next();
}
