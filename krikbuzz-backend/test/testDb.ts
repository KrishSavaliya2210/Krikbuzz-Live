import { connectToMongo } from "../src/db/mongo.js";

// Tests use their own database ("krikbuzz_test") so your real data is never touched.
export async function connectTestDb() {
  const db = await connectToMongo("krikbuzz_test");
  await db.collection("users").deleteMany({});
  return db;
}
