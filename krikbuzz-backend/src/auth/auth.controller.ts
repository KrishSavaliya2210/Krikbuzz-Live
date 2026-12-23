import type { Request, Response } from "express";
import { HttpError } from "../lib/errors.js";
import * as authService from "./auth.service.js";

// The controller reads the request, checks the input, calls the service and sends the response.

export async function signup(req: Request, res: Response) {
  const { email, name, password } = req.body ?? {};

  if (typeof email !== "string" || !/^\S+@\S+\.\S+$/.test(email.trim())) {
    throw new HttpError(400, "A valid email is required");
  }
  if (typeof name !== "string" || !name.trim()) {
    throw new HttpError(400, "Name is required");
  }
  if (typeof password !== "string" || password.length < 6) {
    throw new HttpError(400, "Password must be at least 6 characters");
  }

  const result = await authService.signup(email.trim().toLowerCase(), name.trim(), password);
  res.status(201).json(result);
}

export async function login(req: Request, res: Response) {
  const { email, password } = req.body ?? {};

  if (typeof email !== "string" || typeof password !== "string") {
    throw new HttpError(400, "Email and password are required");
  }

  res.json(await authService.login(email.trim().toLowerCase(), password));
}

// Who am I? requireLogin has already put the user on res.locals.
export function me(_req: Request, res: Response) {
  res.json({ user: res.locals.user });
}
