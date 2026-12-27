import { runsPerOver } from "../lib/scorecard";
import type { MatchDetails } from "../types/match.types";

const W = 420;
const H = 210;
const PAD = { left: 30, right: 8, top: 26, bottom: 30 };

// Runs in every over for both teams, side by side. Red dots mark wickets.
export function RunsChart({ details }: { details: MatchDetails }) {
  const series = runsPerOver(details);
  const overs = details.match.oversPerInnings;
  const peak = Math.max(10, ...series.flatMap((s) => s.runs.map((value) => value ?? 0)));
  const top = Math.ceil(peak / 5) * 5;
  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const group = plotW / overs;
  const bar = Math.min(group * 0.34, 34);
  const y = (value: number) => PAD.top + plotH - (value / top) * plotH;
  const empty = series.every((s) => s.runs.every((value) => value === null));

  const summary = series
    .map((s) => `${s.team}: ${s.runs.map((value, over) => (value === null ? null : `over ${over + 1}, ${value} runs`)).filter(Boolean).join("; ") || "not batted yet"}`)
    .join(". ");

  return (
    <section className="card chart-card" aria-labelledby="chart-title">
      <div className="row">
        <h2 id="chart-title">Runs in every over</h2>
        <ul className="legend plain" aria-hidden="true">
          {series.map((s) => (
            <li key={s.team} className={`tone-${s.tone}`}>
              <i /> {s.team}
            </li>
          ))}
        </ul>
      </div>
      {empty ? (
        <p className="muted">The chart fills in as the overs are bowled.</p>
      ) : (
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Runs in every over. ${summary}`} className="chart">
          {[0, 0.5, 1].map((fraction) => (
            <g key={fraction}>
              <line x1={PAD.left} x2={W - PAD.right} y1={y(top * fraction)} y2={y(top * fraction)} className="grid-line" />
              <text x={PAD.left - 6} y={y(top * fraction) + 4} textAnchor="end" className="axis">
                {Math.round(top * fraction)}
              </text>
            </g>
          ))}
          {Array.from({ length: overs }, (_, over) => {
            const centre = PAD.left + group * over + group / 2;
            return (
              <g key={over}>
                <text x={centre} y={H - 10} textAnchor="middle" className="axis">
                  Over {over + 1}
                </text>
                {series.map((s, index) => {
                  const value = s.runs[over];
                  if (value === null) return null;
                  const x = centre + (index === 0 ? -bar - 2 : 2);
                  const height = Math.max((value / top) * plotH, 2);
                  return (
                    <g key={s.team}>
                      <rect x={x} y={PAD.top + plotH - height} width={bar} height={height} rx="4" className={`bar tone-${s.tone}`} />
                      <text x={x + bar / 2} y={PAD.top + plotH - height - 6} textAnchor="middle" className="bar-label">
                        {value}
                      </text>
                      {Array.from({ length: Math.min(s.wickets[over], 3) }, (_, w) => (
                        <circle key={w} cx={x + bar / 2} cy={PAD.top + plotH - height - 21 - w * 11} r="4.5" className="wicket-dot" />
                      ))}
                    </g>
                  );
                })}
              </g>
            );
          })}
        </svg>
      )}
      {!empty && <p className="muted small">Red dots are wickets.</p>}
    </section>
  );
}
