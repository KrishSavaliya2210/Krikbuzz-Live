import { getDb } from "../db/mongo.js";

// The only file that talks to the "matches" and "balls" collections.

export type MatchRecord = {
  _id: string;
  title: string;
  teams: string[];
  oversPerInnings: number;
};

// One delivery. Every ball also stores the running totals after it, so a ball alone shows the score.
export type BallRecord = {
  matchId: string;
  seq: number; // 1, 2, 3... increases by one for every ball of the match
  cycle: number; // the demo match loops; each loop is a new cycle
  innings: number;
  over: number; // starts at 0: over 3 ball 4 is shown as "3.4"
  ballInOver: number;
  legal: boolean; // false for a wide or no-ball
  battingTeam: string;
  batter: string;
  bowler: string;
  runsBat: number;
  extraType: "wide" | "noball" | null;
  extraRuns: number;
  runs: number; // runsBat + extraRuns
  wicket: boolean;
  wicketKind: string | null;
  totalRuns: number;
  totalWickets: number;
  legalBalls: number;
  overs: string;
  runRate: number;
  inningsEnd: boolean;
  commentary: string | null;
  emittedAt: number;
};

function matches() {
  return getDb().collection<MatchRecord>("matches");
}

function balls() {
  return getDb().collection<BallRecord>("balls");
}

const noId = { projection: { _id: 0 } }; // do not send MongoDB's internal _id

// Each ball number is unique within a match.
export async function createBallIndexes() {
  await balls().createIndex({ matchId: 1, seq: 1 }, { unique: true });
}

// Creates the "demo" match the first time. If it already exists, nothing changes.
export async function seedDemoMatch(oversPerInnings: number) {
  await matches().updateOne(
    { _id: "demo" },
    {
      $setOnInsert: {
        title: "Mumbai Mavericks vs Delhi Dynamos",
        teams: ["Mumbai Mavericks", "Delhi Dynamos"],
        oversPerInnings,
      },
    },
    { upsert: true },
  );
}

export function findAllMatches() {
  return matches().find().toArray();
}

export function findMatch(id: string) {
  return matches().findOne({ _id: id });
}

// The newest ball of the match (or null before the first ball).
export function findLastBall(matchId: string) {
  return balls().find({ matchId }, noId).sort({ seq: -1 }).limit(1).next();
}

// The last ball of one innings, used to get that innings' final score.
export function findLastBallOfInnings(matchId: string, cycle: number, innings: number) {
  return balls().find({ matchId, cycle, innings }, noId).sort({ seq: -1 }).limit(1).next();
}

// The newest `limit` balls, oldest first.
export async function findRecentBalls(matchId: string, limit: number) {
  const newest = await balls().find({ matchId }, noId).sort({ seq: -1 }).limit(limit).toArray();
  return newest.reverse();
}

// Every ball after `since`, in order.
export function findBallsAfter(matchId: string, since: number) {
  return balls()
    .find({ matchId, seq: { $gt: since } }, noId)
    .sort({ seq: 1 })
    .toArray();
}
