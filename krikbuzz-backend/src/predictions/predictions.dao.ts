import type { ObjectId } from "mongodb";
import { getDb } from "../db/mongo.js";
import type { Bucket } from "../scoring/scoreboard.js";

// The only file that talks to the "predictions" collection.

export type PredictionRecord = {
  userId: string;
  userName: string;
  matchId: string;
  cycle: number;
  innings: number;
  over: number; // starts at 0
  bucket: Bucket;
  points: number | null; // null until the over has finished
  createdAt: Date;
};

function predictions() {
  return getDb().collection<PredictionRecord>("predictions");
}

// A fan can only predict an over once. This index is what guarantees it.
export async function createPredictionIndexes() {
  await predictions().createIndex({ userId: 1, matchId: 1, cycle: 1, innings: 1, over: 1 }, { unique: true });
}

// Saves a prediction. Throws a MongoDB error with code 11000 if the fan already predicted this over.
export async function insertPrediction(prediction: PredictionRecord) {
  await predictions().insertOne({ ...prediction });
}

// The latest predictions of one fan, newest first.
export function findPredictionsOfUser(userId: string, matchId: string, limit: number) {
  return predictions()
    .find({ userId, matchId }, { projection: { _id: 0, userId: 0, userName: 0, matchId: 0 } })
    .sort({ createdAt: -1 })
    .limit(limit)
    .toArray();
}

// Predictions for one over that have not been given points yet.
export function findUnscoredPredictions(matchId: string, cycle: number, innings: number, over: number) {
  return predictions().find({ matchId, cycle, innings, over, points: null }).toArray();
}

// Gives points to a prediction. It only works while points is still null, so scoring twice does nothing.
export async function setPoints(id: ObjectId, points: number) {
  await predictions().updateOne({ _id: id, points: null }, { $set: { points } });
}

// Total points per fan, best first. Ties are broken by more right guesses, then by name.
export function findLeaderboardRows(matchId: string, limit: number) {
  return predictions()
    .aggregate<{ _id: string; name: string; points: number; predictions: number; correct: number }>([
      { $match: { matchId } },
      {
        $group: {
          _id: "$userId",
          name: { $last: "$userName" },
          points: { $sum: { $ifNull: ["$points", 0] } },
          predictions: { $sum: 1 },
          correct: { $sum: { $cond: [{ $eq: ["$points", 10] }, 1, 0] } },
        },
      },
      { $sort: { points: -1, correct: -1, name: 1 } },
      { $limit: limit },
    ])
    .toArray();
}
