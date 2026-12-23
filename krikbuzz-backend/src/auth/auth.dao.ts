import { getDb } from "../db/mongo.js";

// DAO = Data Access Object. This is the ONLY file that talks to the "users" collection.
export type UserRecord = {
  email: string;
  name: string;
  passwordHash: string;
  role: "fan" | "admin";
  createdAt: Date;
};

function users() {
  return getDb().collection<UserRecord>("users");
}

// Two users can never share an email.
export async function createUserIndexes() {
  await users().createIndex({ email: 1 }, { unique: true });
}

export function findUserByEmail(email: string) {
  return users().findOne({ email });
}

// Saves a new user and returns its id.
export async function createUser(user: UserRecord) {
  const result = await users().insertOne(user);
  return result.insertedId.toString();
}

// Creates the admin user, or updates it if it already exists.
export async function saveAdmin(email: string, passwordHash: string) {
  await users().updateOne(
    { email },
    { $set: { passwordHash, role: "admin", name: "Admin" }, $setOnInsert: { createdAt: new Date() } },
    { upsert: true },
  );
}
