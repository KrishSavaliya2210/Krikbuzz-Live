import { setCommentary, type BallRecord } from "../matches/matches.dao.js";
import { broadcastMessage } from "../ws/hub.js";
import { askGroq } from "./groq.js";
import { isGrounded } from "./validator.js";

// One line of commentary for every ball.
// It runs AFTER the ball is already saved and sent to the fans, so a slow or broken AI can never delay the feed.

// The plain line we always have, with no AI.
export function templateLine(ball: BallRecord) {
  const where = `${ball.over}.${ball.ballInOver}`;
  const score = `${ball.battingTeam} ${ball.totalRuns}/${ball.totalWickets}`;

  if (ball.wicket) return `OUT! ${ball.bowler} gets ${ball.batter} (${ball.wicketKind}). ${score} after ${ball.overs} overs.`;
  if (ball.extraType === "wide") return `Wide from ${ball.bowler}. ${score}.`;
  if (ball.extraType === "noball") return `No-ball from ${ball.bowler}, ${ball.runs} ${ball.runs === 1 ? "run" : "runs"}. ${score}.`;
  if (ball.runsBat === 6) return `SIX! ${ball.batter} sends ${ball.bowler} over the rope. ${score}.`;
  if (ball.runsBat === 4) return `FOUR! ${ball.batter} finds the gap off ${ball.bowler}. ${score}.`;
  if (ball.runsBat === 0) return `Dot ball. ${ball.bowler} to ${ball.batter}, no run (${where}).`;
  return `${ball.batter} takes ${ball.runsBat} off ${ball.bowler} (${where}). ${score}.`;
}

// The only facts the AI may use.
function ballFacts(ball: BallRecord) {
  return {
    ball: `${ball.over}.${ball.ballInOver}`, bowler: ball.bowler, batter: ball.batter, battingTeam: ball.battingTeam,
    runs: ball.runs, runsFromBat: ball.runsBat, extra: ball.extraType, wicket: ball.wicket, wicketKind: ball.wicketKind,
    teamScore: `${ball.totalRuns}/${ball.totalWickets}`, overs: ball.overs,
  };
}

// Writes the line (AI first, template if the AI fails or makes something up), saves it and tells the fans.
export async function addCommentary(ball: BallRecord) {
  try {
    const facts = ballFacts(ball);
    let text = templateLine(ball);
    let source = "template";

    const aiLine = await askGroq(
      "You are a lively cricket commentator. Write ONE short line (max 20 words) about this ball using only the facts in the JSON. " +
        "Never add any number, name or detail that is not in the facts.",
      JSON.stringify(facts),
      { timeoutMs: 2500, maxTokens: 120 },
    );
    if (aiLine && isGrounded(aiLine, facts)) {
      text = aiLine;
      source = "ai";
    }

    await setCommentary(ball.matchId, ball.seq, text);
    broadcastMessage(ball.matchId, { type: "commentary", ballSeq: ball.seq, text, source });
  } catch (error) {
    console.error("Commentary error:", error); // never let commentary break anything
  }
}
