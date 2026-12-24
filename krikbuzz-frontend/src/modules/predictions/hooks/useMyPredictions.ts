import { useQuery } from "@tanstack/react-query";
import { predictionsKey } from "../constants/predictions.constants";
import { getMyPredictions } from "../services/predictions.service";

export const useMyPredictions = (matchId: string, loggedIn: boolean) =>
  useQuery({ queryKey: predictionsKey(matchId), queryFn: () => getMyPredictions(matchId), enabled: loggedIn });
