import { findOpenOver } from "../../match/lib/match";
import type { MatchDetails } from "../../match/types/match.types";
import type { Prediction } from "../types/predictions.types";

// Which overs a fan can still predict right now. The over being bowled (and every earlier one) is locked.
export function predictionPlan(details: MatchDetails) {
  const last = details.recent.at(-1);
  const open = findOpenOver(details.score, last);
  const lastOver = details.match.oversPerInnings - 1;
  const overs = Array.from({ length: Math.max(0, lastOver - open.over + 1) }, (_, i) => open.over + i);
  const nextCycle = last?.inningsEnd && last.innings === 2; // the match is over, a new one starts next
  return {
    cycle: nextCycle ? details.score.cycle + 1 : details.score.cycle,
    innings: open.innings,
    overs,
    lockedThrough: last && !last.inningsEnd ? last.over : null, // overs up to this one have started
    inningsBreak: !!last?.inningsEnd,
  };
}

// What a prediction earned, in words.
export function predictionResult(points: number | null): { text: string; kind: "right" | "close" | "missed" | "waiting" } {
  if (points === null) return { text: "Waiting for the over to finish", kind: "waiting" };
  if (points >= 10) return { text: "Right range", kind: "right" };
  if (points > 0) return { text: "One range away", kind: "close" };
  return { text: "Missed", kind: "missed" };
}

export const findPrediction = (list: Prediction[], cycle: number, innings: number, over: number) => list.find((p) => p.cycle === cycle && p.innings === innings && p.over === over);

export const bucketLabel = (bucket: string) => (bucket === "11+" ? "11 or more runs" : `${bucket.replace("-", " – ")} runs`);

// [4, 5] -> "4 and 5", [2, 3, 4, 5] -> "2, 3, 4 and 5"
export const joinNumbers = (list: number[]) => (list.length <= 1 ? list.join("") : `${list.slice(0, -1).join(", ")} and ${list.at(-1)}`);
