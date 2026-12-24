// Pure scoring rules. No database here, so they are easy to test.

export type Bucket = "0-5" | "6-10" | "11+";
const BUCKETS: Bucket[] = ["0-5", "6-10", "11+"];

// Overs count LEGAL balls only: 20 legal balls = "3.2" (3 overs and 2 balls).
export function formatOvers(legalBalls: number) {
  return `${Math.floor(legalBalls / 6)}.${legalBalls % 6}`;
}

// Runs per over, rounded to 2 decimals. 0 before the first legal ball.
export function runRate(runs: number, legalBalls: number) {
  if (legalBalls === 0) return 0;
  return Math.round((runs / (legalBalls / 6)) * 100) / 100;
}

// Which prediction bucket do these over runs belong to?
export function bucketFor(runs: number): Bucket {
  if (runs <= 5) return "0-5";
  if (runs <= 10) return "6-10";
  return "11+";
}

export function isBucket(value: unknown): value is Bucket {
  return BUCKETS.includes(value as Bucket);
}

// 10 points for the right bucket, 3 for the next one to it, otherwise 0.
export function scorePrediction(predicted: Bucket, overRuns: number) {
  const gap = Math.abs(BUCKETS.indexOf(predicted) - BUCKETS.indexOf(bucketFor(overRuns)));
  if (gap === 0) return 10;
  if (gap === 1) return 3;
  return 0;
}

// Adds one delivery to the running totals.
// A wide or no-ball adds runs but is NOT a legal ball, so the over does not move.
export function applyDelivery(
  before: { runs: number; wickets: number; legalBalls: number },
  delivery: { runsBat: number; extraRuns: number; legal: boolean; wicket: boolean },
) {
  const runs = before.runs + delivery.runsBat + delivery.extraRuns;
  const wickets = before.wickets + (delivery.wicket ? 1 : 0);
  const legalBalls = before.legalBalls + (delivery.legal ? 1 : 0);

  return { runs, wickets, legalBalls, overs: formatOvers(legalBalls), runRate: runRate(runs, legalBalls) };
}
