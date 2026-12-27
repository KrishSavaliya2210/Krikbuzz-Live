import type { Ball, MatchDetails } from "../types/match.types";

// Pure helpers behind the scoreboard (no React), so they are easy to test.

export type TeamPanel = {
  name: string;
  state: "batting" | "done" | "waiting"; // batting now, finished its innings, or not batting yet
  runs: number;
  wickets: number;
  overs: string;
};

// One panel for each team of the match, in the order the match lists them.
export function teamPanels(details: MatchDetails): TeamPanel[] {
  const { score, match } = details;
  return match.teams.map((name) => {
    if (score.lastSeq > 0 && score.battingTeam === name) {
      return { name, state: score.inningsEnd || targetReached(score) ? "done" : "batting", runs: score.runs, wickets: score.wickets, overs: score.overs };
    }
    if (score.innings1 && score.innings1.team === name) {
      return { name, state: "done", runs: score.innings1.runs, wickets: score.innings1.wickets, overs: score.innings1.overs };
    }
    return { name, state: "waiting", runs: 0, wickets: 0, overs: "0.0" };
  });
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

// The chasing team has passed the target, so the result is decided (the simulator still bowls out its overs).
const targetReached = (score: MatchDetails["score"]) => score.innings === 2 && score.target !== null && score.runs >= score.target;

// True once the result is known: the second innings is over, or the target has been reached.
export const isFinished = (details: MatchDetails) => details.score.innings === 2 && (details.score.inningsEnd || targetReached(details.score));

// The one line under the scores: what is happening in the match right now.
export function matchStatus(details: MatchDetails): string {
  const { score } = details;
  if (score.lastSeq === 0 || !score.battingTeam) return "Waiting for the first ball";

  if (score.innings === 1) {
    return score.inningsEnd ? `${score.battingTeam} finish on ${score.runs}/${score.wickets}` : `${score.battingTeam} are batting first`;
  }

  const target = score.target;
  if (target === null) return `${score.battingTeam} are batting`;
  const need = target - score.runs;
  const ballsLeft = score.oversPerInnings * 6 - score.legalBalls;
  const first = details.match.teams.find((team) => team !== score.battingTeam) ?? "The other side";

  if (need <= 0) return `${score.battingTeam} won by ${plural(10 - score.wickets, "wicket")}`;
  if (score.inningsEnd || score.wickets >= 10 || ballsLeft <= 0) return need === 1 ? "Match tied" : `${first} won by ${plural(need - 1, "run")}`;
  return `${score.battingTeam} need ${plural(need, "run")} from ${plural(ballsLeft, "ball")}`;
}

// Four small numbers that explain the situation. First innings: pace and projection. Chase: target and rate needed.
export function matchStats(details: MatchDetails): { label: string; value: string }[] {
  const { score } = details;
  if (score.lastSeq === 0) return [];
  const ballsLeft = Math.max(score.oversPerInnings * 6 - score.legalBalls, 0);
  const inHand = String(10 - score.wickets);

  if (score.innings === 2 && score.target !== null) {
    const need = score.target - score.runs;
    const required = need > 0 && ballsLeft > 0 ? (need / (ballsLeft / 6)).toFixed(2) : "–";
    return [
      { label: "Target", value: String(score.target) },
      { label: "Runs needed per over", value: required },
      { label: "Runs per over so far", value: score.runRate.toFixed(2) },
      { label: "Wickets in hand", value: inHand },
    ];
  }
  return [
    { label: "Runs per over", value: score.runRate.toFixed(2) },
    { label: "Score at this pace", value: String(Math.round(score.runRate * score.oversPerInnings)) },
    { label: "Wickets in hand", value: inHand },
    { label: "Balls left", value: String(ballsLeft) },
  ];
}

export type OverGroup = { key: string; innings: number; over: number; balls: Ball[]; runs: number; wickets: number };

// Groups balls by over, newest over first and newest ball first inside it.
export function groupByOver(balls: Ball[]): OverGroup[] {
  const groups: OverGroup[] = [];
  for (const ball of [...balls].sort((a, b) => b.seq - a.seq)) {
    const key = `${ball.cycle}-${ball.innings}-${ball.over}`;
    let group = groups.at(-1);
    if (!group || group.key !== key) {
      group = { key, innings: ball.innings, over: ball.over, balls: [], runs: 0, wickets: 0 };
      groups.push(group);
    }
    group.balls.push(ball);
    group.runs += ball.runs;
    if (ball.wicket) group.wickets += 1;
  }
  return groups;
}

// Two letters for the crest: "Mumbai Mavericks" -> "MM".
export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join("");

export type OverBars = { team: string; tone: 0 | 1; runs: (number | null)[]; wickets: number[] };

// Runs and wickets in every over of the current match, for each team (the "runs per over" chart).
// An over is left empty (null) when it has not been bowled, or when its first balls are no longer in the recent list.
export function runsPerOver(details: MatchDetails): OverBars[] {
  const { match, score, recent } = details;
  return match.teams.map((team, index) => {
    const runs: (number | null)[] = Array(match.oversPerInnings).fill(null);
    const wickets: number[] = Array(match.oversPerInnings).fill(0);
    const firstBall: number[] = Array(match.oversPerInnings).fill(Infinity);
    for (const ball of recent) {
      if (ball.cycle !== score.cycle || ball.battingTeam !== team || ball.over >= match.oversPerInnings) continue;
      runs[ball.over] = (runs[ball.over] ?? 0) + ball.runs;
      if (ball.wicket) wickets[ball.over] += 1;
      firstBall[ball.over] = Math.min(firstBall[ball.over], ball.ballInOver);
    }
    return { team, tone: index as 0 | 1, runs: runs.map((value, over) => (firstBall[over] === 1 ? value : null)), wickets };
  });
}

// Short code for a team: "Mumbai Mavericks" -> "MM".
export const teamCode = initials;
