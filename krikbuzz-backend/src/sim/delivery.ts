import { config } from "../config.js";
import type { BallRecord } from "../matches/matches.dao.js";
import { applyDelivery } from "../scoring/scoreboard.js";
import { TEAMS } from "./teams.js";

// Makes the next delivery from the previous one. No database here, so it is easy to test.
// `random` returns a number from 0 up to (not including) 1. Tests pass their own to get the same balls every time.

export type NewBall = Omit<BallRecord, "matchId" | "seq" | "commentary" | "emittedAt">;

type Outcome = { weight: number; runsBat?: number; extra?: "wide" | "noball"; wicket?: boolean };

// Bigger weight = happens more often (out of 100 in total).
const OUTCOMES: Outcome[] = [
  { weight: 30, runsBat: 0 },
  { weight: 26, runsBat: 1 },
  { weight: 9, runsBat: 2 },
  { weight: 1, runsBat: 3 },
  { weight: 12, runsBat: 4 },
  { weight: 6, runsBat: 6 },
  { weight: 5, extra: "wide" },
  { weight: 3, extra: "noball" },
  { weight: 8, wicket: true },
];

const WICKET_KINDS = ["bowled", "caught", "lbw", "run out"];

function pickOutcome(random: () => number) {
  let roll = random() * 100;
  for (const outcome of OUTCOMES) {
    roll -= outcome.weight;
    if (roll < 0) return outcome;
  }
  return OUTCOMES[0];
}

export function nextBall(
  last: BallRecord | null,
  random: () => number = Math.random,
  startNewCycle = false,
  oversPerInnings = config.oversPerInnings,
): NewBall {
  // Where does this ball belong? Start fresh, or carry on from the last ball.
  let cycle = 1;
  let innings = 1;
  let before = { runs: 0, wickets: 0, legalBalls: 0 };

  if (last && startNewCycle) {
    cycle = last.cycle + 1;
  } else if (last && last.inningsEnd) {
    if (last.innings === 1) {
      cycle = last.cycle;
      innings = 2;
    } else {
      cycle = last.cycle + 1; // both innings are done: the match starts again
    }
  } else if (last) {
    cycle = last.cycle;
    innings = last.innings;
    before = { runs: last.totalRuns, wickets: last.totalWickets, legalBalls: last.legalBalls };
  }

  // What happens on this ball?
  const outcome = pickOutcome(random);
  const runsBat = outcome.runsBat ?? 0;
  const extraType = outcome.extra ?? null;
  const extraRuns = extraType ? 1 : 0;
  const legal = extraType === null;
  const wicket = outcome.wicket ?? false;

  const after = applyDelivery(before, { runsBat, extraRuns, legal, wicket });
  const over = Math.floor(before.legalBalls / 6);

  const batting = TEAMS[innings - 1];
  const bowling = TEAMS[innings % 2];

  return {
    cycle,
    innings,
    over,
    ballInOver: (before.legalBalls % 6) + (legal ? 1 : 0),
    legal,
    battingTeam: batting.name,
    batter: batting.players[Math.min(before.wickets + (before.legalBalls % 2), 10)],
    bowler: bowling.players[6 + (over % 5)],
    runsBat,
    extraType,
    extraRuns,
    runs: runsBat + extraRuns,
    wicket,
    wicketKind: wicket ? WICKET_KINDS[Math.floor(random() * WICKET_KINDS.length)] : null,
    totalRuns: after.runs,
    totalWickets: after.wickets,
    legalBalls: after.legalBalls,
    overs: after.overs,
    runRate: after.runRate,
    inningsEnd: after.wickets >= 10 || after.legalBalls >= oversPerInnings * 6,
  };
}
