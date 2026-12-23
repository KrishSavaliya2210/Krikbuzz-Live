import "dotenv/config";

// All settings come from the .env file.
export const config = {
  port: Number(process.env.PORT ?? 4000),
  mongoUri: process.env.MONGODB_URI ?? "",
  dbName: process.env.MONGODB_DB ?? "krikbuzz",
  frontendUrl: process.env.CORS_ORIGIN ?? "http://localhost:5173",
  jwtSecret: process.env.JWT_SECRET || "dev-only-secret",
  adminEmail: (process.env.ADMIN_EMAIL ?? "").toLowerCase(),
  oversPerInnings: 5,
  adminPassword: process.env.ADMIN_PASSWORD ?? "",
};
