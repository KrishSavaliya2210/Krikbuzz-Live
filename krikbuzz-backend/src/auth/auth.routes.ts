import { Router, type NextFunction, type Request, type Response } from "express";
import { HttpError } from "../lib/errors.js";
import { makeRateLimiter } from "../lib/rateLimit.js";
import { requireLogin } from "../middleware/auth.js";
import * as controller from "./auth.controller.js";

// 20 tries per minute for each IP address
const authLimiter = makeRateLimiter("auth", 20, 60_000);
async function limitAttempts(req: Request, _res: Response, next: NextFunction) {
  const { limited, secondsToWait } = await authLimiter.hit(req.ip ?? "");
  if (limited) throw new HttpError(429, "Too many attempts, try again in a minute", { "Retry-After": String(secondsToWait) });
  next();
}

// Which URL goes to which controller function.
const router = Router();
router.post("/signup", limitAttempts, controller.signup);
router.post("/login", limitAttempts, controller.login);
router.get("/me", requireLogin, controller.me);

export default router;
