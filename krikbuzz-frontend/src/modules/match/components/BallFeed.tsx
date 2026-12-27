import { ballBadge, overLabel } from "../lib/match";
import { groupByOver } from "../lib/scorecard";
import type { Ball } from "../types/match.types";

// Ball by ball, newest first, grouped by over so it is easy to follow.
export function BallFeed({ balls }: { balls: Ball[] }) {
  const groups = groupByOver(balls);

  return (
    <section aria-label="Ball by ball">
      <h2 className="section-title">Ball by ball</h2>
      {groups.length === 0 ? (
        <p className="empty">No balls yet. The next one will appear here the moment it is bowled.</p>
      ) : (
        <div className="over-groups">
          {groups.map((group) => (
            <div key={group.key} className="over-group">
              <h3 className="over-head">
                <span>
                  Innings {group.innings} · Over {group.over + 1}
                </span>
                <span className="muted small">
                  {group.runs} {group.runs === 1 ? "run" : "runs"}
                  {group.wickets > 0 ? ` · ${group.wickets} ${group.wickets === 1 ? "wicket" : "wickets"}` : ""}
                </span>
              </h3>
              <ol className="feed">
                {group.balls.map((ball) => {
                  const badge = ballBadge(ball);
                  return (
                    <li key={ball.seq} className={`feed-item ${badge.kind}`} data-seq={ball.seq}>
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
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
