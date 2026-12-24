import { useQuery } from "@tanstack/react-query";
import { matchKey } from "../constants/match.constants";
import { getMatch } from "../services/match.service";

export const useMatch = (matchId: string) => useQuery({ queryKey: matchKey(matchId), queryFn: () => getMatch(matchId) });
