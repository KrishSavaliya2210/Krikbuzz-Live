import { config } from "../config.js";
import { seedDemoMatch } from "./matches.dao.js";

// Runs once when the server starts: creates the demo match.
// The matches URLs and controller are added in the next phase.
export async function initMatches() {
  await seedDemoMatch(config.oversPerInnings);
}
