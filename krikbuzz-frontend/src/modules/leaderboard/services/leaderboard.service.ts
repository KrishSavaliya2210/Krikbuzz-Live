import { apiFetch } from "../../../lib/api";
import type { LeaderRow } from "../types/leaderboard.types";

export const getLeaderboard = (matchId: string) => apiFetch<{ leaderboard: LeaderRow[] }>(`/matches/${matchId}/leaderboard`);
