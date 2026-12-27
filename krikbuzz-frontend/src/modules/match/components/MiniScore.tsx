import { Link } from "react-router-dom";
import { ballBadge } from "../lib/match";
import { matchStatus, teamPanels } from "../lib/scorecard";
import type { MatchDetails } from "../types/match.types";
import { Crest } from "./Crest";

// A compact scoreboard for the side of other pages (chat, ask, predict), so you never lose the match.
export function MiniScore({ details }: { details: MatchDetails }) {
  const { score, recent } = details;
  const last = recent.at(-1);
  const thisOver = last ? recent.filter((ball) => ball.cycle === score.cycle && ball.innings === score.innings && ball.over === last.over) : [];

  return (
    <section className="card mini-score" aria-label="Live score">
      <div className="row">
        <h2>Live score</h2>
        <Link to="/" className="small">Full scoreboard</Link>
      </div>
      {teamPanels(details).map((panel, index) => (
        <div key={panel.name} className={`mini-team tone-${index}`}>
          <Crest name={panel.name} tone={index as 0 | 1} size={30} />
          <span className="mini-name">{panel.name}</span>
          <strong className="mini-runs">{panel.state === "waiting" ? "–" : `${panel.runs}/${panel.wickets}`}</strong>
          <span className="muted small mini-overs">{panel.state === "waiting" ? "" : `${panel.overs} ov`}</span>
        </div>
      ))}
      <p className="mini-status">{matchStatus(details)}</p>
      {thisOver.length > 0 && (
        <ol className="badges small-badges" aria-label="This over">
          {thisOver.map((ball) => {
            const badge = ballBadge(ball);
            return <li key={ball.seq} className={`badge ${badge.kind}`}>{badge.text}</li>;
          })}
        </ol>
      )}
    </section>
  );
}
