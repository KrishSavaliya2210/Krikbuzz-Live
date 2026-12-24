import { apiFetch } from "../../../lib/api";
import type { AskAnswer } from "../types/ask.types";

export const askMatch = (matchId: string, question: string) => apiFetch<AskAnswer>(`/matches/${matchId}/ask`, { method: "POST", body: { question } });
