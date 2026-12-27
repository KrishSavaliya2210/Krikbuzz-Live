import { isFinished, matchStats, matchStatus, teamPanels } from "../lib/scorecard";
import type { MatchDetails } from "../types/match.types";
import { Crest } from "./Crest";

const STATE_TEXT = { batting: "Batting now", done: "Innings over", waiting: "Yet to bat" };

// The main scoreboard: both teams face to face with big live numbers, what is happening, and four numbers that explain it.
export function ScoreCard({ details }: { details: MatchDetails }) {
  const { score, match } = details;
  const panels = teamPanels(details);
  const stats = matchStats(details);
  const finished = isFinished(details);

  return (
    <section className="scorecard" aria-label="Scoreboard">
      <div className="sc-top">
        <span className={finished ? "tag-finished" : "tag-live"}>{finished ? "Finished" : "Live"}</span>
        <span className="sc-title">{match.title}</span>
        {score.lastSeq > 0 && (
          <span className="sc-meta">
            Innings {score.innings} of 2 · {match.oversPerInnings} overs a side
          </span>
        )}
      </div>

      <div className="sc-teams" aria-live="polite" aria-atomic="true">
        {panels.map((panel, index) => (
          <div key={panel.name} className={`sc-team tone-${index} ${panel.state}`}>
            {panel.state === "batting" && <span className="chip-bat">Batting</span>}
            <Crest name={panel.name} tone={index as 0 | 1} size={52} />
            <h2>{panel.name}</h2>
            <p className="sc-score">
              {panel.state === "waiting" ? (
                <span className="sc-wait">–</span>
              ) : (
                <>
                  <span key={`${panel.runs}/${panel.wickets}`} className="sc-runs pop">
                    {panel.runs}/{panel.wickets}
                  </span>
                  <span className="sc-overs">{panel.overs} ov</span>
                </>
              )}
            </p>
            <p className="sc-state">{STATE_TEXT[panel.state]}</p>
          </div>
        ))}
        <span className="sc-vs" aria-hidden="true">
          VS
        </span>
      </div>

      <p className="sc-status">{matchStatus(details)}</p>

      {stats.length > 0 && (
        <dl className="stats">
          {stats.map((stat) => (
            <div key={stat.label}>
              <dt>{stat.label}</dt>
              <dd>{stat.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}
