import { Router } from "express";
import * as controller from "./matches.controller.js";

// Which URL goes to which controller function.
const router = Router();
router.get("/", controller.listMatches);
router.get("/:id", controller.getMatch);
router.get("/:id/balls", controller.getBalls);

export default router;
