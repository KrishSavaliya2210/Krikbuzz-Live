import { apiFetch } from "../../../lib/api";
import type { Prediction, PredictionInput } from "../types/predictions.types";

export const placePrediction = (matchId: string, body: PredictionInput) =>
  apiFetch<{ prediction: Prediction }>(`/matches/${matchId}/predictions`, { method: "POST", body });
export const getMyPredictions = (matchId: string) => apiFetch<{ predictions: Prediction[] }>(`/matches/${matchId}/predictions/mine`);
