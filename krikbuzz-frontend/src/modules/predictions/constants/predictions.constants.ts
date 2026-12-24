import type { Bucket } from "../types/predictions.types";

export const predictionsKey = (matchId: string) => ["predictions", matchId] as const;

export const BUCKETS: { value: Bucket; label: string }[] = [
  { value: "0-5", label: "0 – 5 runs" },
  { value: "6-10", label: "6 – 10 runs" },
  { value: "11+", label: "11+ runs" },
];
