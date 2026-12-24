import { getDb } from "../db/mongo.js";
import type { BallRecord } from "../matches/matches.dao.js";

// Reads balls for the "Ask the match" and the innings summary.

function balls() {
  return getDb().collection<BallRecord>("balls");
}

// Every ball of one loop (cycle) of the match, in order. Small: a cycle is about 70 balls.
export function findBallsOfCycle(matchId: string, cycle: number) {
  return balls().find({ matchId, cycle }, { projection: { _id: 0 } }).sort({ seq: 1 }).toArray();
}

// The last ball of the newest finished innings (optionally only innings 1 or 2).
export function findLastInningsEnd(matchId: string, innings?: number) {
  return balls()
    .find({ matchId, inningsEnd: true, ...(innings ? { innings } : {}) }, { projection: { _id: 0 } })
    .sort({ seq: -1 })
    .limit(1)
    .next();
}
