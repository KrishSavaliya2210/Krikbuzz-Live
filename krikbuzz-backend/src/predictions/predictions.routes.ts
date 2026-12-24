import { Router } from "express";
import { requireLogin } from "../middleware/auth.js";
import * as controller from "./predictions.controller.js";

// Which URL goes to which controller function.
const router = Router();
router.post("/:id/predictions", requireLogin, controller.placePrediction);
router.get("/:id/predictions/mine", requireLogin, controller.myPredictions);
router.get("/:id/leaderboard", controller.leaderboard);

export default router;
