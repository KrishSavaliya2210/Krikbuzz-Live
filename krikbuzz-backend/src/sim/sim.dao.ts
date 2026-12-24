import { getDb } from "../db/mongo.js";

// The only file that talks to the "locks" collection.
// A lease says "I am the one running the simulator right now", so two servers never bowl at once.

function locks() {
  return getDb().collection<{ _id: string; owner: string; expiresAt: number }>("locks");
}

// Tries to take (or renew) the lease for `ms` milliseconds. Returns true if we hold it.
export async function takeLease(name: string, owner: string, ms: number) {
  const now = Date.now();

  try {
    // Matches if the lease is ours or has expired. If someone else holds it, nothing matches,
    // MongoDB tries to create a second lease with the same name, and fails with error 11000.
    await locks().updateOne(
      { _id: name, $or: [{ owner }, { expiresAt: { $lt: now } }] },
      { $set: { owner, expiresAt: now + ms } },
      { upsert: true },
    );
    return true;
  } catch (error) {
    if ((error as { code?: number }).code === 11000) return false;
    throw error;
  }
}
