import { describe, expect, it } from "vitest";
import type { BallRecord } from "../../src/matches/matches.dao.js";
import { nextBall } from "../../src/sim/delivery.js";

// A random number generator that gives the same numbers every run.
function seededRandom(seed: number) {
  let value = seed;
  return () => {
    value = (value * 1664525 + 1013904223) % 4294967296;
    return value / 4294967296;
  };
}

// Plays `count` balls in a row and returns them.
function playBalls(count: number, seed = 1) {
  const random = seededRandom(seed);
  const balls: BallRecord[] = [];
  let last: BallRecord | null = null;

  for (let i = 0; i < count; i++) {
    const ball: BallRecord = { ...nextBall(last, random, false, 5), matchId: "demo", seq: i + 1, commentary: null, emittedAt: 0 };
    balls.push(ball);
    last = ball;
  }
  return balls;
}

describe("nextBall", () => {
  const balls = playBalls(500);

  it("starts with innings 1 of cycle 1 when there is no previous ball", () => {
    const first = nextBall(null, seededRandom(1), false, 5);
    expect(first).toMatchObject({ cycle: 1, innings: 1, battingTeam: "Mumbai Mavericks" });
    expect(first.totalRuns).toBe(first.runs);
  });

  it("adds each ball to the running totals of its innings", () => {
    for (let i = 1; i < balls.length; i++) {
      const [before, ball] = [balls[i - 1], balls[i]];
      if (before.cycle === ball.cycle && before.innings === ball.innings) {
        expect(ball.totalRuns).toBe(before.totalRuns + ball.runs);
        expect(ball.totalWickets).toBe(before.totalWickets + (ball.wicket ? 1 : 0));
        expect(ball.legalBalls).toBe(before.legalBalls + (ball.legal ? 1 : 0));
      } else {
        expect(ball.totalRuns).toBe(ball.runs); // a new innings starts from zero
        expect(ball.legalBalls).toBe(ball.legal ? 1 : 0);
      }
    }
  });

  it("wides and no-balls are not legal and are never wickets", () => {
    const extras = balls.filter((b) => b.extraType);
    expect(extras.length).toBeGreaterThan(0);
    for (const b of extras) {
      expect(b.legal).toBe(false);
      expect(b.extraRuns).toBe(1);
      expect(b.wicket).toBe(false);
    }
    for (const b of balls.filter((x) => !x.extraType)) expect(b.legal).toBe(true);
  });

  it("an innings ends after 5 overs (30 legal balls) or 10 wickets, and not before", () => {
    for (const b of balls) {
      expect(b.inningsEnd).toBe(b.legalBalls >= 30 || b.totalWickets >= 10);
      expect(b.over).toBeLessThan(5);
    }
  });

  it("goes innings 1, innings 2, then a new cycle, with the other team batting", () => {
    const order = balls.filter((b, i) => i === 0 || b.innings !== balls[i - 1].innings || b.cycle !== balls[i - 1].cycle);
    expect(order.slice(0, 3).map((b) => `${b.cycle}.${b.innings}`)).toEqual(["1.1", "1.2", "2.1"]);
    expect(order[0].battingTeam).toBe("Mumbai Mavericks");
    expect(order[1].battingTeam).toBe("Delhi Dynamos");
  });

  it("can be told to start a new cycle straight away", () => {
    const random = seededRandom(5);
    const mid = nextBall(null, random, false, 5);
    const last = { ...mid, matchId: "demo", seq: 1, commentary: null, emittedAt: 0 };
    expect(nextBall(last, random, true, 5)).toMatchObject({ cycle: 2, innings: 1 });
  });

  it("the batter, bowler and over number always make sense", () => {
    for (const b of balls) {
      expect(b.batter).toBeTruthy();
      expect(b.bowler).toBeTruthy();
      expect(b.ballInOver).toBeLessThanOrEqual(6);
      expect(b.runs).toBe(b.runsBat + b.extraRuns);
    }
  });
});
