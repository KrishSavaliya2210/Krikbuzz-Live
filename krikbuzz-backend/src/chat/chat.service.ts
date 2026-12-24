import { checkMessage } from "../ai/moderation.js";
import { HttpError } from "../lib/errors.js";
import { makeRateLimiter } from "../lib/rateLimit.js";
import { findMatch } from "../matches/matches.dao.js";
import { broadcastMessage } from "../ws/hub.js";
import { createChatIndexes, findRecentMessages, insertMessage, type ChatRecord } from "./chat.dao.js";

// 5 messages every 10 seconds for each fan.
const chatLimiter = makeRateLimiter(5, 10_000);

// Runs once when the server starts.
export async function initChat() {
  await createChatIndexes();
}

// What we send to the frontend for one message.
function toMessage(id: string, record: ChatRecord) {
  return { id, userId: record.userId, name: record.userName, text: record.text, createdAt: record.createdAt };
}

export async function sendMessage(user: { id: string; name?: string }, matchId: string, text: string) {
  if (!(await findMatch(matchId))) throw new HttpError(404, "Match not found");

  // Too many messages? (Blocked messages count too, so abuse cannot be spammed either.)
  if (chatLimiter.isLimited(user.id)) {
    const wait = Math.max(1, chatLimiter.secondsToWait(user.id));
    throw new HttpError(429, "Slow down: 5 messages every 10 seconds", { "Retry-After": String(wait) });
  }

  // Is it abusive?
  const verdict = await checkMessage(text);
  if (!verdict.allowed) {
    throw new HttpError(422, `Message blocked by moderation (${verdict.reason})`);
  }

  const record: ChatRecord = { matchId, userId: user.id, userName: user.name ?? "Fan", text, createdAt: new Date() };
  const message = toMessage(await insertMessage(record), record);

  broadcastMessage(matchId, { type: "chat", message }); // every fan watching sees it straight away
  return message;
}

export async function getMessages(matchId: string, limit: number) {
  if (!(await findMatch(matchId))) throw new HttpError(404, "Match not found");

  const records = await findRecentMessages(matchId, limit);
  return records.map((record) => toMessage(record._id.toString(), record));
}
