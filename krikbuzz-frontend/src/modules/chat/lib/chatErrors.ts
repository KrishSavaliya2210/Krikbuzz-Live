import { ApiError } from "../../../lib/api";

// Turns a failed send into a friendly sentence.
export function chatErrorText(error: unknown): string | null {
  if (!(error instanceof ApiError)) return null;
  if (error.status === 422) return "That message was blocked by moderation. Please keep it friendly.";
  if (error.status === 429) return `Slow down: only 5 messages every 10 seconds.${error.retryAfter ? ` Try again in ${error.retryAfter}s.` : ""}`;
  return error.message;
}
