import { randomUUID } from "node:crypto";
import { config } from "../config.js";
import { changeSimControl, deleteBallsBeforeCycle, findLastBall, insertBall, readSimControl } from "../matches/matches.dao.js";
import { addCommentary } from "../ai/commentary.js";
import { scoreFinishedOver } from "../predictions/predictions.service.js";
import { broadcastBall } from "../ws/hub.js";
import { takeLease } from "./sim.dao.js";
import { nextBall } from "./delivery.js";

// Drives the "demo" match: one ball every few seconds, forever.
const MATCH_ID = "demo";
const KEEP_CYCLES = 50; // how many finished loops of the match to keep
const owner = randomUUID(); // who this server is, for the lease
let timer: NodeJS.Timeout | undefined;

// Bowls one ball. It looks at the last saved ball, so after a restart it simply carries on.
export async function bowlOne(startNewCycle = false) {
  const last = await findLastBall(MATCH_ID);
  const next = nextBall(last, Math.random, startNewCycle);

  const ball = { ...next, matchId: MATCH_ID, seq: (last?.seq ?? 0) + 1, commentary: null, emittedAt: Date.now() };
  await insertBall(ball);
  broadcastBall(ball); // send it to every fan right away
  void addCommentary(ball); // commentary follows as a separate message; we do not wait for it
  await scoreFinishedOver(ball); // if this ball ended an over, give out the prediction points

  // A new loop of the match started: forget the very old loops.
  if (!last || last.cycle !== ball.cycle) await deleteBallsBeforeCycle(MATCH_ID, ball.cycle - KEEP_CYCLES);

  return ball;
}

// One step of the loop: do we run the simulator, does the admin want something, bowl a ball.
export async function tick() {
  // Only one server at a time may bowl.
  if (!(await takeLease(`sim:${MATCH_ID}`, owner, 10_000))) return null;

  const control = await readSimControl(MATCH_ID);
  const adminWantsBall = control.pending > 0 || control.reset;
  if (control.paused && !adminWantsBall) return null;

  if (control.pending > 0) await changeSimControl(MATCH_ID, { pendingChange: -1 });
  if (control.reset) await changeSimControl(MATCH_ID, { reset: false });

  return bowlOne(control.reset);
}

export function startSimulator() {
  async function loop() {
    const startedAt = Date.now();
    try {
      await tick();
    } catch (error) {
      console.error("Simulator error:", error);
    }
    // Wait for the rest of the interval, so the time spent bowling does not slow the pace.
    const wait = Math.max(0, config.simIntervalMs - (Date.now() - startedAt));
    timer = setTimeout(loop, wait);
  }
  loop();
}

export function stopSimulator() {
  clearTimeout(timer);
}
