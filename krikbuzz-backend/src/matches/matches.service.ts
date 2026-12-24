import { config } from "../config.js";
import { HttpError } from "../lib/errors.js";
import {
  changeSimControl,
  createBallIndexes,
  findAllMatches,
  findBallsAfter,
  findLastBall,
  findLastBallOfInnings,
  findMatch,
  findRecentBalls,
  seedDemoMatch,
  type MatchRecord,
} from "./matches.dao.js";

// Runs once when the server starts: makes the indexes and the demo match.
export async function initMatches() {
  await createBallIndexes();
  await seedDemoMatch(config.oversPerInnings);
}

// The scoreboard. Every ball stores the running totals, so the score is simply the last ball.
async function getScore(match: MatchRecord) {
  const last = await findLastBall(match._id);

  if (!last) {
    return {
      cycle: 1, innings: 1, battingTeam: null, runs: 0, wickets: 0, legalBalls: 0, overs: "0.0",
      runRate: 0, inningsEnd: false, lastSeq: 0, oversPerInnings: match.oversPerInnings,
      innings1: null, target: null,
    };
  }

  // In the second innings, also show the first innings score and the target.
  let innings1 = null;
  if (last.innings === 2) {
    const first = await findLastBallOfInnings(match._id, last.cycle, 1);
    if (first) {
      innings1 = { team: first.battingTeam, runs: first.totalRuns, wickets: first.totalWickets, overs: first.overs };
    }
  }

  return {
    cycle: last.cycle,
    innings: last.innings,
    battingTeam: last.battingTeam,
    runs: last.totalRuns,
    wickets: last.totalWickets,
    legalBalls: last.legalBalls,
    overs: last.overs,
    runRate: last.runRate,
    inningsEnd: last.inningsEnd,
    lastSeq: last.seq,
    oversPerInnings: match.oversPerInnings,
    innings1,
    target: innings1 ? innings1.runs + 1 : null,
  };
}

export async function listMatches() {
  const matches = await findAllMatches();

  return Promise.all(
    matches.map(async (match) => ({
      id: match._id,
      title: match.title,
      teams: match.teams,
      oversPerInnings: match.oversPerInnings,
      score: await getScore(match),
    })),
  );
}

// One match with its score and its latest 40 balls.
export async function getMatchDetails(id: string) {
  const match = await findMatch(id);
  if (!match) throw new HttpError(404, "Match not found");

  const score = await getScore(match);
  const recent = await findRecentBalls(id, 40);

  return {
    match: { id: match._id, title: match.title, teams: match.teams, oversPerInnings: match.oversPerInnings },
    score,
    lastSeq: score.lastSeq,
    recent,
  };
}

// Every ball after `since`. A reconnecting fan uses this to catch up.
export async function getBallsAfter(id: string, since: number) {
  if (!(await findMatch(id))) throw new HttpError(404, "Match not found");
  return findBallsAfter(id, since);
}

export type SimAction = "ball" | "pause" | "resume" | "reset";

// Admin controls for the demo match. The simulator picks the change up on its next tick.
export async function simulate(id: string, action: SimAction) {
  if (!(await findMatch(id))) throw new HttpError(404, "Match not found");

  if (action === "pause") await changeSimControl(id, { paused: true });
  if (action === "resume") await changeSimControl(id, { paused: false });
  if (action === "ball") await changeSimControl(id, { pendingChange: 1 }); // bowl one ball even if paused
  if (action === "reset") await changeSimControl(id, { reset: true }); // start a fresh match
}
