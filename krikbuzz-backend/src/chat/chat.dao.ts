import { getDb } from "../db/mongo.js";

// The only file that talks to the "chat_messages" collection.

export type ChatRecord = {
  matchId: string;
  userId: string;
  userName: string;
  text: string;
  createdAt: Date;
};

function messages() {
  return getDb().collection<ChatRecord>("chat_messages");
}

export async function createChatIndexes() {
  await messages().createIndex({ matchId: 1, createdAt: -1 });
}

// Saves a message and returns its id.
export async function insertMessage(message: ChatRecord) {
  const result = await messages().insertOne({ ...message });
  return result.insertedId.toString();
}

// The latest `limit` messages of a match, oldest first.
export async function findRecentMessages(matchId: string, limit: number) {
  const newest = await messages().find({ matchId }).sort({ createdAt: -1 }).limit(limit).toArray();
  return newest.reverse();
}
