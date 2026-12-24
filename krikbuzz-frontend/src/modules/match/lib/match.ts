import type { Ball, MatchDetails, Score } from "../types/match.types";

// Small pure helpers (no React), so they are easy to test.

// Adds one live ball to the cached match: the feed, and the scoreboard (every ball carries the running totals).
// `refetch` is true when the innings changed, because the target needs data the ball does not carry.
export function applyBall(old: MatchDetails, ball: Ball): { data: MatchDetails; refetch: boolean } {
  if (ball.seq <= old.lastSeq) return { data: old, refetch: false }; // already have it

  const recent = [...old.recent.filter((b) => b.seq !== ball.seq), ball].sort((a, b) => a.seq - b.seq).slice(-60);
  const score: Score = {
    ...old.score,
    cycle: ball.cycle,
    innings: ball.innings,
    battingTeam: ball.battingTeam,
    runs: ball.totalRuns,
    wickets: ball.totalWickets,
    legalBalls: ball.legalBalls,
    overs: ball.overs,
    runRate: ball.runRate,
    inningsEnd: ball.inningsEnd,
    lastSeq: ball.seq,
  };
  const refetch = ball.innings !== old.score.innings || ball.cycle !== old.score.cycle;
  return { data: { ...old, score, lastSeq: ball.seq, recent }, refetch };
}

// Attaches the commentary line to its ball.
export function applyCommentary(old: MatchDetails, ballSeq: number, text: string): MatchDetails {
  return { ...old, recent: old.recent.map((ball) => (ball.seq === ballSeq ? { ...ball, commentary: text } : ball)) };
}

// The first over a fan can still predict (the over being bowled right now is already locked).
export function findOpenOver(score: Score, last: Ball | undefined) {
  if (!last) return { innings: 1, over: 0 };
  if (last.inningsEnd) return { innings: last.innings === 1 ? 2 : 1, over: 0 };
  return { innings: last.innings, over: last.over + 1 };
}

// What to show in the small circle for a ball: 4, 6, W, Wd, Nb, a dot or the runs.
export function ballBadge(ball: Ball): { text: string; kind: "wicket" | "six" | "four" | "extra" | "dot" | "run" } {
  if (ball.wicket) return { text: "W", kind: "wicket" };
  if (ball.extraType === "wide") return { text: ball.runs > 1 ? `Wd${ball.runs}` : "Wd", kind: "extra" };
  if (ball.extraType === "noball") return { text: "Nb", kind: "extra" };
  if (ball.runsBat === 6) return { text: "6", kind: "six" };
  if (ball.runsBat === 4) return { text: "4", kind: "four" };
  if (ball.runsBat === 0) return { text: "•", kind: "dot" };
  return { text: String(ball.runsBat), kind: "run" };
}

export const overLabel = (ball: Ball) => `${ball.over}.${ball.ballInOver}`;

// Seconds to wait before reconnecting: grows with each failed try, with random jitter so a crowd does not reconnect together.
export function reconnectDelay(attempt: number, random = Math.random) {
  const base = Math.min(15_000, 500 * 2 ** attempt);
  return Math.round(base * (0.5 + random() * 0.5));
}
