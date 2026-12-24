import cors from "cors";
import express, { type NextFunction, type Request, type Response } from "express";
import authRoutes from "./auth/auth.routes.js";
import askRoutes from "./ask/ask.routes.js";
import chatRoutes from "./chat/chat.routes.js";
import { config } from "./config.js";
import matchesRoutes from "./matches/matches.routes.js";
import predictionsRoutes from "./predictions/predictions.routes.js";

const app = express();

app.use(cors({ origin: config.frontendUrl, exposedHeaders: ["Retry-After"] })); // the browser may read Retry-After
app.use(express.json());

// Health check: tells us the server is running.
app.get("/api/health", (_req, res) => {
  res.json({ status: "ok" });
});

// The server clock. The load test uses it to measure how long a ball takes to reach a fan.
app.get("/api/time", (_req, res) => {
  res.json({ now: Date.now() });
});

// Routes of each module. Add one line here for every new module.
app.use("/api/auth", authRoutes);
app.use("/api/matches", matchesRoutes);
app.use("/api/matches", predictionsRoutes);
app.use("/api/matches", chatRoutes);
app.use("/api/matches", askRoutes);

// Unknown /api URL.
app.use("/api", (_req, res) => {
  res.status(404).json({ error: "Not found" });
});

// Any error thrown above ends up here and becomes a JSON response.
// HttpError (and bad JSON from express.json) carry a status like 400 or 409; anything else is a 500.
app.use((error: { status?: number; message: string; headers?: Record<string, string> }, _req: Request, res: Response, _next: NextFunction) => {
  const status = error.status ?? 500;
  if (status === 500) console.error(error);
  if (error.headers) res.set(error.headers); // e.g. Retry-After on a 429
  res.status(status).json({ error: status === 500 ? "Something went wrong" : error.message });
});

export default app;
