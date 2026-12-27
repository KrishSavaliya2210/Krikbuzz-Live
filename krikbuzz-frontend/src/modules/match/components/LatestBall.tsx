import { ballBadge, overLabel } from "../lib/match";
import type { Ball } from "../types/match.types";

// The most recent ball, large, with its commentary line.
export function LatestBall({ ball }: { ball: Ball | undefined }) {
  if (!ball) return null;
  const badge = ballBadge(ball);
  return (
    <section className={`card latest ${badge.kind}`} aria-label="Latest ball">
      <span key={ball.seq} className={`badge big-badge pop ${badge.kind}`}>
        {badge.text}
      </span>
      <div>
        <p className="muted small">
          Latest ball · {overLabel(ball)} · {ball.bowler} to {ball.batter}
        </p>
        <p className="latest-text">{ball.commentary ?? <span className="muted">Commentary is on its way…</span>}</p>
      </div>
    </section>
  );
}
