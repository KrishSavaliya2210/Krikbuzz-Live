import { Router } from "express";
import { requireAdmin, requireLogin } from "../middleware/auth.js";
import * as controller from "./matches.controller.js";

// Which URL goes to which controller function.
const router = Router();
router.get("/", controller.listMatches);
router.get("/:id", controller.getMatch);
router.get("/:id/balls", controller.getBalls);
router.post("/:id/simulate", requireLogin, requireAdmin, controller.simulate); // admin only

export default router;
