import { apiFetch } from "../../../lib/api";
import type { ChatMessage } from "../types/chat.types";

export const getChatHistory = (matchId: string) => apiFetch<{ messages: ChatMessage[] }>(`/matches/${matchId}/chat?limit=50`);
export const sendChatMessage = (matchId: string, text: string) =>
  apiFetch<{ message: ChatMessage }>(`/matches/${matchId}/chat`, { method: "POST", body: { text } });
