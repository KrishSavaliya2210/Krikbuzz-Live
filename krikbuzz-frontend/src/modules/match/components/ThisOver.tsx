import { ballBadge } from "../lib/match";
import type { Ball, MatchDetails } from "../types/match.types";

// The balls of the over being bowled, as round badges, with a small key.
export function ThisOver({ details }: { details: MatchDetails }) {
  const { score, recent } = details;
  const last = recent.at(-1);
  const balls: Ball[] = last ? recent.filter((ball) => ball.cycle === score.cycle && ball.innings === score.innings && ball.over === last.over) : [];

  return (
    <section className="card" aria-label="This over">
      <div className="row">
        <h2>{last ? `This over (over ${last.over + 1})` : "This over"}</h2>
        <span className="muted small">{balls.reduce((sum, ball) => sum + ball.runs, 0)} runs</span>
      </div>
      {balls.length === 0 ? (
        <p className="muted">The first ball of the match has not been bowled yet.</p>
      ) : (
        <ol className="badges" aria-label="Balls this over">
          {balls.map((ball) => {
            const badge = ballBadge(ball);
            return (
              <li key={ball.seq} className={`badge ${badge.kind}`}>
                {badge.text}
              </li>
            );
          })}
        </ol>
      )}
      <p className="key muted small">
        <span><b className="badge dot">•</b> no run</span>
        <span><b className="badge four">4</b> four</span>
        <span><b className="badge six">6</b> six</span>
        <span><b className="badge wicket">W</b> wicket</span>
        <span><b className="badge extra">Wd</b> wide / no-ball</span>
      </p>
    </section>
  );
}
