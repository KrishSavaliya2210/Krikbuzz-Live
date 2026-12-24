import { ballBadge } from "../lib/match";
import type { Ball, Score } from "../types/match.types";

// The big score card. aria-live makes screen readers announce a change.
export function Scoreboard({ title, score, recent }: { title: string; score: Score; recent: Ball[] }) {
  const thisOver = recent.filter((ball) => ball.innings === score.innings && ball.cycle === score.cycle && ball.over === recent.at(-1)?.over).slice(-8);

  if (score.lastSeq === 0) {
    return (
      <section className="card score" aria-label="Scoreboard">
        <p className="muted">{title}</p>
        <p className="big">Waiting for the first ball…</p>
      </section>
    );
  }

  return (
    <section className="card score" aria-label="Scoreboard">
      <p className="muted">
        {title} · Innings {score.innings}
      </p>
      <div aria-live="polite" aria-atomic="true">
        <p className="team">{score.battingTeam}</p>
        <p className="big">
          {score.runs}/{score.wickets} <span className="overs">({score.overs} ov)</span>
        </p>
        <p className="muted">
          Run rate {score.runRate.toFixed(2)}
          {score.innings === 1 ? ` · ${score.oversPerInnings} overs match` : ""}
        </p>
        {score.target !== null && score.innings === 2 && (
          <p className="target">
            Target {score.target} · need {Math.max(score.target - score.runs, 0)} more
            {score.innings1 ? ` (${score.innings1.team} ${score.innings1.runs}/${score.innings1.wickets})` : ""}
          </p>
        )}
      </div>
      <ol className="badges" aria-label="This over">
        {thisOver.map((ball) => {
          const badge = ballBadge(ball);
          return (
            <li key={ball.seq} className={`badge ${badge.kind}`}>
              {badge.text}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
