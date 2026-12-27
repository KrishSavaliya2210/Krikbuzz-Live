import type { Bucket } from "../types/predictions.types";

export const predictionsKey = (matchId: string) => ["predictions", matchId] as const;

export const BUCKETS: { value: Bucket; title: string; range: string; hint: string }[] = [
  { value: "0-5", title: "Quiet over", range: "0 – 5 runs", hint: "Tight bowling, few boundaries" },
  { value: "6-10", title: "Steady over", range: "6 – 10 runs", hint: "A normal over with a boundary or two" },
  { value: "11+", title: "Big over", range: "11 or more runs", hint: "Sixes, fours and extras" },
];

export const PREDICTION_STEPS = [
  { title: "Pick an over", text: "Choose an over that has not started yet." },
  { title: "Guess the runs", text: "Pick a range: 0–5, 6–10 or 11+ runs in that over." },
  { title: "Collect points", text: "10 points for the right range, 3 if you are one range away, 0 otherwise. An over locks when its first ball is bowled." },
];
