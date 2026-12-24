import { useQuery } from "@tanstack/react-query";
import { leaderboardKey } from "../constants/leaderboard.constants";
import { getLeaderboard } from "../services/leaderboard.service";

export const useLeaderboard = (matchId: string) => useQuery({ queryKey: leaderboardKey(matchId), queryFn: () => getLeaderboard(matchId) });
