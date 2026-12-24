import "dotenv/config";

// All settings come from the .env file.
export const config = {
  port: Number(process.env.PORT ?? 4000),
  mongoUri: process.env.MONGODB_URI ?? "",
  dbName: process.env.MONGODB_DB ?? "krikbuzz",
  frontendUrl: process.env.CORS_ORIGIN ?? "http://localhost:5173",
  jwtSecret: process.env.JWT_SECRET || "dev-only-secret",
  redisUrl: process.env.REDIS_URL ?? "", // empty = one server only; set it to run several servers
  groqKey: process.env.GROQ_API_KEY ?? "",
  groqModel: process.env.GROQ_MODEL ?? "openai/gpt-oss-20b",
  adminEmail: (process.env.ADMIN_EMAIL ?? "").toLowerCase(),
  oversPerInnings: 5,
  simIntervalMs: Number(process.env.SIM_INTERVAL_MS ?? 2000), // one ball every 2 seconds (the rule is at most 3)
  adminPassword: process.env.ADMIN_PASSWORD ?? "",
};
