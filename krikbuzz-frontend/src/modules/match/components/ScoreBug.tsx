import { Link } from "react-router-dom";
import { teamCode, teamPanels } from "../lib/scorecard";
import type { MatchDetails } from "../types/match.types";

// A tiny live score in the header, so the score is visible on every page.
export function ScoreBug({ details }: { details: MatchDetails }) {
  const panels = teamPanels(details);
  const started = details.score.lastSeq > 0;
  const label = started ? panels.map((p) => (p.state === "waiting" ? `${p.name} yet to bat` : `${p.name} ${p.runs} for ${p.wickets}`)).join(", ") : "Match about to start";

  return (
    <Link to="/" className="scorebug" aria-label={`Live score: ${label}. Go to the scoreboard.`}>
      {panels.map((panel, index) => (
        <span key={panel.name} className={`sb-team tone-${index} ${panel.state}`} aria-hidden="true">
          {teamCode(panel.name)}
          <b>{panel.state === "waiting" ? "–" : `${panel.runs}/${panel.wickets}`}</b>
        </span>
      ))}
      {started && (
        <span className="sb-overs" aria-hidden="true">
          {details.score.overs}
        </span>
      )}
    </Link>
  );
}
