import { useAuth } from "../../auth/hooks/useAuth";
import { useMyPredictions } from "../hooks/useMyPredictions";
import { bucketLabel, predictionResult } from "../lib/predictions";

// Everything the fan has predicted and what each prediction earned.
export function MyPredictions({ matchId }: { matchId: string }) {
  const { user } = useAuth();
  const mine = useMyPredictions(matchId, !!user);
  if (!user) return null;

  const list = mine.data?.predictions ?? [];
  const total = list.reduce((sum, p) => sum + (p.points ?? 0), 0);

  return (
    <section className="card" aria-labelledby="mine-title">
      <div className="row">
        <h2 id="mine-title">My predictions</h2>
        {list.length > 0 && <span className="tag">{total} points</span>}
      </div>
      {mine.isPending ? (
        <p className="muted">Loading…</p>
      ) : list.length === 0 ? (
        <p className="empty">You have not predicted yet. Pick an over above and make your first guess.</p>
      ) : (
        <ul className="plain pred-list">
          {list.map((p) => {
            const result = predictionResult(p.points);
            return (
              <li key={`${p.cycle}-${p.innings}-${p.over}`} className={`pred ${result.kind}`}>
                <div>
                  <strong>
                    Innings {p.innings} · Over {p.over + 1}
                  </strong>
                  <p className="muted small">You said {bucketLabel(p.bucket)}</p>
                </div>
                <div className="pred-result">
                  <span className="pred-points">{p.points === null ? "…" : `+${p.points}`}</span>
                  <span className="small">{result.text}</span>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
