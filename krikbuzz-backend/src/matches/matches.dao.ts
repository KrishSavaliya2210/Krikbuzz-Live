import { getDb } from "../db/mongo.js";

// The only file that talks to the "matches" and "balls" collections.

export type MatchRecord = {
  _id: string;
  title: string;
  teams: string[];
  oversPerInnings: number;
  // Admin controls for the simulator. The simulator reads these on every ball.
  sim?: { paused: boolean; pending: number; reset: boolean };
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
        sim: { paused: false, pending: 0, reset: false },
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

// Saves one new ball.
export async function insertBall(ball: BallRecord) {
  await balls().insertOne({ ...ball });
}

// Saves the commentary line of a ball (it arrives a moment after the ball itself).
export async function setCommentary(matchId: string, seq: number, text: string) {
  await balls().updateOne({ matchId, seq }, { $set: { commentary: text } });
}

// Removes the balls of old cycles so the demo match does not grow forever.
export async function deleteBallsBeforeCycle(matchId: string, cycle: number) {
  await balls().deleteMany({ matchId, cycle: { $lt: cycle } });
}

// What the admin asked the simulator to do. Older matches may not have the field yet.
export async function readSimControl(matchId: string) {
  const match = await matches().findOne({ _id: matchId });
  return { paused: false, pending: 0, reset: false, ...match?.sim };
}

// Changes the admin controls. `pendingChange` adds to (or subtracts from) the "bowl a ball" counter.
export async function changeSimControl(
  matchId: string,
  change: { paused?: boolean; reset?: boolean; pendingChange?: number },
) {
  const set: Record<string, boolean> = {};
  if (change.paused !== undefined) set["sim.paused"] = change.paused;
  if (change.reset !== undefined) set["sim.reset"] = change.reset;

  const update: Record<string, object> = {};
  if (Object.keys(set).length) update.$set = set;
  if (change.pendingChange) update.$inc = { "sim.pending": change.pendingChange };

  await matches().updateOne({ _id: matchId }, update);
}

// Total runs scored in one over, wides and no-balls included.
export async function sumRunsOfOver(matchId: string, cycle: number, innings: number, over: number) {
  const result = await balls()
    .aggregate<{ runs: number }>([
      { $match: { matchId, cycle, innings, over } },
      { $group: { _id: null, runs: { $sum: "$runs" } } },
    ])
    .toArray();
  return result[0]?.runs ?? 0;
}
