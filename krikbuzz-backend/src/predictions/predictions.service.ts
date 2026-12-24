import { HttpError } from "../lib/errors.js";
import { findLastBall, findMatch, sumRunsOfOver, type BallRecord } from "../matches/matches.dao.js";
import { scorePrediction, type Bucket } from "../scoring/scoreboard.js";
import { broadcastMessage } from "../ws/hub.js";
import {
  createPredictionIndexes,
  findLeaderboardRows,
  findPredictionsOfUser,
  findUnscoredPredictions,
  insertPrediction,
  setPoints,
} from "./predictions.dao.js";

// Runs once when the server starts.
export async function initPredictions() {
  await createPredictionIndexes();
}

// The first over that has not started yet. Fans can predict this over and any later one in the same innings.
function firstOpenOver(last: BallRecord | null) {
  if (!last) return { cycle: 1, innings: 1, over: 0 };

  if (last.inningsEnd) {
    return last.innings === 1
      ? { cycle: last.cycle, innings: 2, over: 0 }
      : { cycle: last.cycle + 1, innings: 1, over: 0 }; // both innings done: the match starts again
  }

  return { cycle: last.cycle, innings: last.innings, over: last.over + 1 }; // the current over is already locked
}

export async function placePrediction(
  user: { id: string; name?: string },
  matchId: string,
  input: { innings: number; over: number; bucket: Bucket },
) {
  const match = await findMatch(matchId);
  if (!match) throw new HttpError(404, "Match not found");
  if (input.over >= match.oversPerInnings) throw new HttpError(400, `over must be less than ${match.oversPerInnings}`);

  // Locked: wrong innings, or this over has already started (or finished).
  const open = firstOpenOver(await findLastBall(matchId));
  if (input.innings !== open.innings || input.over < open.over) {
    throw new HttpError(409, "Predictions for this over are closed");
  }

  try {
    await insertPrediction({
      userId: user.id,
      userName: user.name ?? "Fan",
      matchId,
      cycle: open.cycle,
      innings: input.innings,
      over: input.over,
      bucket: input.bucket,
      points: null,
      createdAt: new Date(),
    });
  } catch (error) {
    if ((error as { code?: number }).code === 11000) throw new HttpError(409, "You already predicted this over");
    throw error;
  }

  return { cycle: open.cycle, innings: input.innings, over: input.over, bucket: input.bucket, points: null };
}

export function getMyPredictions(userId: string, matchId: string) {
  return findPredictionsOfUser(userId, matchId, 20);
}

export async function getLeaderboard(matchId: string, limit = 50) {
  const rows = await findLeaderboardRows(matchId, limit);
  return rows.map((row, index) => ({
    rank: index + 1,
    userId: row._id,
    name: row.name,
    points: row.points,
    predictions: row.predictions,
    correct: row.correct,
  }));
}

// The simulator calls this after every ball. When the ball finished an over,
// it gives points to every prediction for that over and tells all fans the new leaderboard.
export async function scoreFinishedOver(ball: BallRecord) {
  const overFinished = (ball.legal && ball.legalBalls % 6 === 0) || ball.inningsEnd;
  if (!overFinished) return;

  const overRuns = await sumRunsOfOver(ball.matchId, ball.cycle, ball.innings, ball.over);

  for (const prediction of await findUnscoredPredictions(ball.matchId, ball.cycle, ball.innings, ball.over)) {
    await setPoints(prediction._id, scorePrediction(prediction.bucket, overRuns));
  }

  broadcastMessage(ball.matchId, { type: "leaderboard", leaderboard: await getLeaderboard(ball.matchId, 20) });
}
