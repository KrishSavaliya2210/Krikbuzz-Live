import { useQuery } from "@tanstack/react-query";
import { summaryKey } from "../constants/match.constants";
import { getSummary } from "../services/match.service";

// The summary only exists once an innings has finished, so a 409 is normal and is not retried.
export const useSummary = (matchId: string) => useQuery({ queryKey: summaryKey(matchId), queryFn: () => getSummary(matchId), retry: false });
