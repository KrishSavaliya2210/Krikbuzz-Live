import { Router } from "express";
import * as controller from "./ask.controller.js";

// Which URL goes to which controller function. Anyone may ask; no login needed.
const router = Router();
router.post("/:id/ask", controller.ask);
router.get("/:id/summary", controller.summary);

export default router;
