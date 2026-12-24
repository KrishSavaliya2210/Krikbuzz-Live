import { apiFetch } from "../../../lib/api";
import type { MatchDetails, Summary } from "../types/match.types";

export const getMatch = (matchId: string) => apiFetch<MatchDetails>(`/matches/${matchId}`);
export const getSummary = (matchId: string) => apiFetch<Summary>(`/matches/${matchId}/summary`);
