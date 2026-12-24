import { useSummary } from "../hooks/useSummary";
import { ballBadge, overLabel } from "../lib/match";
import type { Ball } from "../types/match.types";

// The ball-by-ball feed, newest first, with the AI commentary line when it has arrived.
export function BallFeed({ matchId, balls }: { matchId: string; balls: Ball[] }) {
  const summary = useSummary(matchId);

  return (
    <div className="stack">
      {summary.data && (
        <section className="card summary" aria-label="Innings summary">
          <h2>
            Innings {summary.data.innings} summary <span className="tag">{summary.data.source === "ai" ? "AI" : "auto"}</span>
          </h2>
          <p>{summary.data.summary}</p>
          <ul>
            {summary.data.highlights.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </section>
      )}

      {balls.length === 0 ? (
        <p className="empty">No balls yet. The next one will appear here.</p>
      ) : (
        <ol className="feed" aria-label="Ball by ball">
          {[...balls].reverse().map((ball) => {
            const badge = ballBadge(ball);
            return (
              <li key={ball.seq} className="feed-item" data-seq={ball.seq}>
                <span className={`badge ${badge.kind}`}>{badge.text}</span>
                <div>
                  <p className="feed-over">
                    {overLabel(ball)} · {ball.bowler} to {ball.batter} · {ball.totalRuns}/{ball.totalWickets}
                  </p>
                  <p className="feed-text">{ball.commentary ?? <span className="muted">…</span>}</p>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
