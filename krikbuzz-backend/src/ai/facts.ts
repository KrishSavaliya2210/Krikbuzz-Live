import type { BallRecord } from "../matches/matches.dao.js";
import { TEAMS } from "../sim/teams.js";

// Every number we tell a fan is counted here, from the saved balls. The AI only gets to reword these facts.

// "1 wicket", "2 wickets", "0 wickets"
export function count(n: number, word: string, plural = `${word}s`) {
  return `${n} ${n === 1 ? word : plural}`;
}

export type Facts = Record<string, string | number | null>;
export type Answer = { intent: string; facts: Facts; text: string };

type Batting = { runs: number; balls: number; fours: number; sixes: number };
type Bowling = { wickets: number; runs: number; legalBalls: number };

export function battingStats(balls: BallRecord[]) {
  const stats = new Map<string, Batting>();
  for (const ball of balls) {
    const row = stats.get(ball.batter) ?? { runs: 0, balls: 0, fours: 0, sixes: 0 };
    row.runs += ball.runsBat;
    if (ball.extraType !== "wide") row.balls += 1; // a batter does not face a wide
    if (ball.runsBat === 4) row.fours += 1;
    if (ball.runsBat === 6) row.sixes += 1;
    stats.set(ball.batter, row);
  }
  return stats;
}

export function bowlingStats(balls: BallRecord[]) {
  const stats = new Map<string, Bowling>();
  for (const ball of balls) {
    const row = stats.get(ball.bowler) ?? { wickets: 0, runs: 0, legalBalls: 0 };
    row.runs += ball.runs;
    if (ball.legal) row.legalBalls += 1;
    if (ball.wicket) row.wickets += 1;
    stats.set(ball.bowler, row);
  }
  return stats;
}

function best<T>(stats: Map<string, T>, score: (row: T) => number) {
  let top: { name: string; row: T } | null = null;
  for (const [name, row] of stats) {
    if (!top || score(row) > score(top.row)) top = { name, row };
  }
  return top;
}

export const topScorer = (balls: BallRecord[]) => best(battingStats(balls), (row) => row.runs * 1000 - row.balls);
export const topBowler = (balls: BallRecord[]) => best(bowlingStats(balls), (row) => row.wickets * 1000 - row.runs);

// Finds a player named in the question: full name, or a first/last name that belongs to only one player.
function findPlayer(question: string) {
  const text = question.toLowerCase();
  const players = TEAMS.flatMap((team) => team.players);
  const tokenCount = new Map<string, number>();
  for (const player of players) {
    for (const token of player.toLowerCase().split(" ")) tokenCount.set(token, (tokenCount.get(token) ?? 0) + 1);
  }
  return (
    players.find((player) => text.includes(player.toLowerCase())) ??
    players.find((player) =>
      player.toLowerCase().split(" ").some((token) => tokenCount.get(token) === 1 && new RegExp(`\\b${token}\\b`).test(text)),
    ) ??
    null
  );
}

export const REFUSAL =
  "I can only answer from this match's live data: the score, target, run rate, wickets, top scorer, best bowler, " +
  "boundaries, extras, the last ball, or a player's numbers. I don't have that information.";

// Picks what the fan is asking about and builds the facts + a plain answer. Returns null if we cannot answer it.
export function answerQuestion(question: string, balls: BallRecord[]): Answer | null {
  const q = question.toLowerCase();

  // Questions about the future, opinions or anything outside the data are not answerable.
  if (/\b(will|going to|predict|forecast|chance|probab|should|better than|weather|who wins?)\b/.test(q)) return null;

  const last = balls.at(-1);
  const player = findPlayer(question);
  const isCricket =
    player || /\b(score|run|target|chase|need|wicket|out|bowl|bat|four|six|boundar|extra|wide|no.?ball|over|rate|rpo|ball|innings|lead|win|top|most|best|how many|total)/.test(q);
  if (!isCricket) return null;

  if (!last) return { intent: "none", facts: {}, text: "No ball has been bowled yet, so there is nothing to report." };

  const innings = balls.filter((ball) => ball.innings === last.innings);

  // A named player.
  if (player) {
    const bat = battingStats(balls).get(player);
    const bowl = bowlingStats(balls).get(player);
    if (!bat && !bowl) return { intent: "player", facts: { player }, text: `${player} has not batted or bowled in this match yet.` };

    const facts: Facts = { player };
    const parts: string[] = [];
    if (bat) {
      Object.assign(facts, { runs: bat.runs, ballsFaced: bat.balls, fours: bat.fours, sixes: bat.sixes });
      parts.push(`${player} has scored ${count(bat.runs, "run")} off ${count(bat.balls, "ball")} (${count(bat.fours, "four")}, ${count(bat.sixes, "six", "sixes")})`);
    }
    if (bowl) {
      Object.assign(facts, { wickets: bowl.wickets, runsConceded: bowl.runs, ballsBowled: bowl.legalBalls });
      parts.push(`${bat ? "and " : `${player} `}has taken ${count(bowl.wickets, "wicket")} for ${count(bowl.runs, "run")} in ${count(bowl.legalBalls, "legal ball")}`);
    }
    return { intent: "player", facts, text: `${parts.join(" ")}.` };
  }

  if (/top scor|most runs|highest scor|best bat|leading (run|bat)|who (has )?scored (the )?most/.test(q)) {
    const top = topScorer(balls)!;
    return {
      intent: "top_scorer",
      facts: { player: top.name, runs: top.row.runs, ballsFaced: top.row.balls, fours: top.row.fours, sixes: top.row.sixes },
      text: `${top.name} is the top scorer with ${count(top.row.runs, "run")} off ${count(top.row.balls, "ball")}.`,
    };
  }

  if (/most wickets|best bowl|top bowl|leading wicket|who (has )?taken the most/.test(q)) {
    const top = topBowler(balls)!;
    return {
      intent: "top_bowler",
      facts: { player: top.name, wickets: top.row.wickets, runsConceded: top.row.runs, ballsBowled: top.row.legalBalls },
      text: `${top.name} is the best bowler with ${count(top.row.wickets, "wicket")} for ${count(top.row.runs, "run")}.`,
    };
  }

  if (/last ball|latest|previous ball|just happen|what happened/.test(q)) {
    const facts: Facts = {
      overs: `${last.over}.${last.ballInOver}`, bowler: last.bowler, batter: last.batter, runs: last.runs,
      wicket: last.wicket ? "yes" : "no", extra: last.extraType,
    };
    const what = last.wicket ? `a wicket (${last.wicketKind})` : last.extraType ? `a ${last.extraType} (${count(last.runs, "run")})` : count(last.runs, "run");
    return { intent: "last_ball", facts, text: `On ${facts.overs}, ${last.bowler} to ${last.batter}: ${what}.` };
  }

  if (/boundar|\bfours?\b|\bsixe?s?\b/.test(q)) {
    const fours = innings.filter((ball) => ball.runsBat === 4).length;
    const sixes = innings.filter((ball) => ball.runsBat === 6).length;
    return {
      intent: "boundaries",
      facts: { battingTeam: last.battingTeam, fours, sixes },
      text: `${last.battingTeam} have hit ${count(fours, "four")} and ${count(sixes, "six", "sixes")} in this innings.`,
    };
  }

  if (/extra|wide|no.?ball/.test(q)) {
    const wides = innings.filter((ball) => ball.extraType === "wide").length;
    const noBalls = innings.filter((ball) => ball.extraType === "noball").length;
    const extraRuns = innings.reduce((sum, ball) => sum + ball.extraRuns, 0);
    return {
      intent: "extras",
      facts: { wides, noBalls, extraRuns },
      text: `In this innings there have been ${count(wides, "wide")} and ${count(noBalls, "no-ball")}, giving ${count(extraRuns, "extra run")}.`,
    };
  }

  if (/wicket|fallen|how many out|\bout\b/.test(q)) {
    return {
      intent: "wickets",
      facts: { battingTeam: last.battingTeam, wickets: last.totalWickets, overs: last.overs },
      text: `${last.battingTeam} have lost ${count(last.totalWickets, "wicket")} after ${last.overs} overs.`,
    };
  }

  if (/run ?rate|rpo|economy/.test(q)) {
    return {
      intent: "run_rate",
      facts: { battingTeam: last.battingTeam, runRate: last.runRate, runs: last.totalRuns, overs: last.overs },
      text: `${last.battingTeam}'s run rate is ${last.runRate} runs per over (${last.totalRuns} runs in ${last.overs} overs).`,
    };
  }

  // The score, and in the second innings, what is needed to win.
  const first = last.innings === 2 ? balls.filter((ball) => ball.innings === 1).at(-1) : null;
  const facts: Facts = {
    battingTeam: last.battingTeam, innings: last.innings, runs: last.totalRuns, wickets: last.totalWickets,
    overs: last.overs, runRate: last.runRate,
  };
  let text = `${last.battingTeam} are ${last.totalRuns}/${last.totalWickets} after ${last.overs} overs (run rate ${last.runRate}).`;

  if (first) {
    const target = first.totalRuns + 1;
    const needed = target - last.totalRuns;
    Object.assign(facts, { target, runsNeeded: Math.max(needed, 0) });
    text += needed > 0 ? ` They need ${needed} more to win (target ${target}).` : ` They have passed the target of ${target}.`;
  }
  return { intent: "score", facts, text };
}
