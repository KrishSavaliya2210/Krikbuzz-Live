import { askGroq } from "../ai/groq.js";
import { answerQuestion, battingStats, bowlingStats, count, REFUSAL, topBowler, topScorer } from "../ai/facts.js";
import { isGrounded } from "../ai/validator.js";
import { HttpError } from "../lib/errors.js";
import { findLastBall, findMatch } from "../matches/matches.dao.js";
import type { BallRecord } from "../matches/matches.dao.js";
import { findBallsOfCycle, findLastInningsEnd } from "./ask.dao.js";

// "Ask the match": the numbers come from the database. The AI may only reword them.
export async function askMatch(matchId: string, question: string) {
  if (!(await findMatch(matchId))) throw new HttpError(404, "Match not found");

  const last = await findLastBall(matchId);
  const balls = last ? await findBallsOfCycle(matchId, last.cycle) : [];

  const answer = answerQuestion(question, balls);
  if (!answer) return { answer: REFUSAL, source: "refused" };

  // Ask the AI to say it nicely. Accept it only if every number and name is in our facts.
  const aiText = await askGroq(
    "You answer a cricket fan's question in 1 or 2 short sentences using ONLY the facts in the JSON. " +
      "Mention every fact that helps answer the question (for example the target and runs needed in a chase). " +
      "Never add, guess or calculate any number or name that is not in the facts.",
    `Question: ${question}\nFacts: ${JSON.stringify(answer.facts)}`,
    { timeoutMs: 3000, maxTokens: 150 },
  );
  // The facts already answer the question, so an AI that says "I don't have that" is wrong: use our answer.
  const gaveUp = aiText !== null && /(don.t|do not|doesn.t) (have|know)|cannot|can.t/i.test(aiText);
  if (aiText && !gaveUp && isGrounded(aiText, answer.facts, question)) return { answer: aiText, source: "ai" };

  return { answer: answer.text, source: "data" };
}

// ---- Innings summary (G2) ----

const summaryCache = new Map<string, object>(); // a finished innings never changes, so we keep its summary

// Picks facts about one finished innings and turns them into exactly 3 highlights.
function buildSummary(balls: BallRecord[]) {
  const end = balls.at(-1)!;
  const scorer = topScorer(balls)!;
  const bowler = topBowler(balls)!;

  const runsPerOver = new Map<number, number>();
  for (const ball of balls) runsPerOver.set(ball.over, (runsPerOver.get(ball.over) ?? 0) + ball.runs);
  const [bigOver, bigOverRuns] = [...runsPerOver.entries()].sort((a, b) => b[1] - a[1])[0];

  const fours = balls.filter((ball) => ball.runsBat === 4).length;
  const sixes = balls.filter((ball) => ball.runsBat === 6).length;
  const extras = balls.reduce((sum, ball) => sum + ball.extraRuns, 0);

  const facts = {
    team: end.battingTeam, runs: end.totalRuns, wickets: end.totalWickets, overs: end.overs, runRate: end.runRate,
    topScorer: scorer.name, topScorerRuns: scorer.row.runs, topScorerBalls: scorer.row.balls,
    bestBowler: bowler.name, bestBowlerWickets: bowler.row.wickets, bestBowlerRuns: bowler.row.runs,
    biggestOver: bigOver, biggestOverRuns: bigOverRuns, fours, sixes, extras,
  };

  // More than 3 candidates; the first 3 that apply are used. Run rate is always there, so there are always 3.
  const pool = [
    `${scorer.name} top-scored with ${scorer.row.runs} off ${count(scorer.row.balls, "ball")} (${count(scorer.row.fours, "four")}, ${count(scorer.row.sixes, "six", "sixes")}).`,
    bowler.row.wickets > 0 ? `${bowler.name} was the best bowler with ${count(bowler.row.wickets, "wicket")} for ${count(bowler.row.runs, "run")}.` : null,
    `Over ${bigOver} was the most expensive, going for ${count(bigOverRuns, "run")}.`,
    fours + sixes > 0 ? `${end.battingTeam} hit ${count(fours, "four")} and ${count(sixes, "six", "sixes")}.` : null,
    extras > 0 ? `The bowlers gave away ${count(extras, "extra run")} in wides and no-balls.` : null,
    `${end.battingTeam} scored at ${end.runRate} runs per over.`,
  ];
  const highlights = pool.filter((line): line is string => line !== null).slice(0, 3);

  const template = `${end.battingTeam} finished on ${end.totalRuns}/${end.totalWickets} after ${end.overs} overs (run rate ${end.runRate}).`;
  return { facts, highlights, template, end };
}

export async function getInningsSummary(matchId: string, innings?: number) {
  if (!(await findMatch(matchId))) throw new HttpError(404, "Match not found");

  const end = await findLastInningsEnd(matchId, innings);
  if (!end) throw new HttpError(409, "That innings has not finished yet");

  const key = `${matchId}:${end.cycle}:${end.innings}`;
  const cached = summaryCache.get(key);
  if (cached) return cached;

  const balls = (await findBallsOfCycle(matchId, end.cycle)).filter((ball) => ball.innings === end.innings);
  const { facts, highlights, template } = buildSummary(balls);

  let summary = template;
  let source = "data";
  const aiText = await askGroq(
    "Write a 2-sentence summary of a finished cricket innings using ONLY the facts in the JSON. " +
      "Never add any number or name that is not in the facts.",
    JSON.stringify(facts),
    { timeoutMs: 3500, maxTokens: 200 },
  );
  if (aiText && isGrounded(aiText, facts)) {
    summary = aiText;
    source = "ai";
  }

  const result = { innings: end.innings, cycle: end.cycle, team: end.battingTeam, runs: end.totalRuns, wickets: end.totalWickets, overs: end.overs, summary, highlights, source };
  summaryCache.set(key, result);
  if (summaryCache.size > 20) summaryCache.delete(summaryCache.keys().next().value!);
  return result;
}
