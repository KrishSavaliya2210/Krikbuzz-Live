import { getDb } from "../db/mongo.js";

// The only file that talks to the "matches" collection.
type MatchRecord = {
  _id: string;
  title: string;
  teams: string[];
  oversPerInnings: number;
};

function matches() {
  return getDb().collection<MatchRecord>("matches");
}

// Creates the "demo" match the first time. If it already exists, nothing changes.
export async function seedDemoMatch(oversPerInnings: number) {
  await matches().updateOne(
    { _id: "demo" },
    {
      $setOnInsert: {
        title: "Mumbai Mavericks vs Delhi Dynamos",
        teams: ["Mumbai Mavericks", "Delhi Dynamos"],
        oversPerInnings,
      },
    },
    { upsert: true },
  );
}
