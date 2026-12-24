import { Router } from "express";
import { requireLogin } from "../middleware/auth.js";
import * as controller from "./chat.controller.js";

// Which URL goes to which controller function.
const router = Router();
router.post("/:id/chat", requireLogin, controller.sendMessage);
router.get("/:id/chat", controller.getMessages);

export default router;
