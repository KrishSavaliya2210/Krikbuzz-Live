import app from "./app.js";
import { initAuth } from "./auth/auth.service.js";
import { initChat } from "./chat/chat.service.js";
import { config } from "./config.js";
import { connectToMongo } from "./db/mongo.js";
import { connectRedis } from "./lib/redis.js";
import { initMatches } from "./matches/matches.service.js";
import { initPredictions } from "./predictions/predictions.service.js";
import { startSimulator } from "./sim/simulator.js";
import { bus } from "./ws/bus.js";
import { attachWebSocket } from "./ws/hub.js";

async function start() {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is empty. Add a long random value to the .env file.");
  }

  await connectToMongo();
  await connectRedis(config.redisUrl); // optional: lets several servers share live events and rate limits
  await bus.start();

  // Setup for each module (indexes, seed data).
  await initAuth();
  await initMatches();
  await initPredictions();
  await initChat();

  const server = app.listen(config.port, () => {
    console.log(`Server running on http://localhost:${config.port}`);
  });

  attachWebSocket(server); // fans connect to ws://localhost:4000/ws

  startSimulator(); // the demo match starts playing
}

start().catch((error) => {
  console.error("Could not start the server:", error.message);
  process.exit(1);
});
