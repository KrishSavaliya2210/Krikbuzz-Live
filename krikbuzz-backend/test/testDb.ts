import { connectToMongo } from "../src/db/mongo.js";

// Each test file passes its own name, so it gets its own empty database ("krikbuzz_test_<name>").
// Your real data is never touched, and test files running at the same time cannot disturb each other.
export async function connectTestDb(name: string) {
  const db = await connectToMongo(`krikbuzz_test_${name}`);
  await db.dropDatabase();
  return db;
}
