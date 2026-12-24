import { useMutation, useQueryClient } from "@tanstack/react-query";
import { predictionsKey } from "../constants/predictions.constants";
import { placePrediction } from "../services/predictions.service";
import type { PredictionInput } from "../types/predictions.types";

export const usePlacePrediction = (matchId: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: PredictionInput) => placePrediction(matchId, body),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: predictionsKey(matchId) }),
  });
};
