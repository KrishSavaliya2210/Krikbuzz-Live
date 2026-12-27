import { useSummary } from "../hooks/useSummary";

// Summary and three highlights of the innings that just finished (only for the match being shown).
export function InningsSummary({ matchId, cycle }: { matchId: string; cycle: number }) {
  const summary = useSummary(matchId);
  if (!summary.data || summary.data.cycle !== cycle) return null;
  const { data } = summary;
  return (
    <section className="card summary" aria-label="Innings summary">
      <div className="row">
        <h2>
          Innings {data.innings} in short: {data.team}
        </h2>
        <span className="tag">{data.source === "ai" ? "AI wording" : "Auto"}</span>
      </div>
      <p>{data.summary}</p>
      <ul>
        {data.highlights.map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </section>
  );
}
