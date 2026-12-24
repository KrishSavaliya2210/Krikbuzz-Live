import { useState } from "react";
import { useAuth } from "../../auth/hooks/useAuth";
import { findOpenOver } from "../../match/lib/match";
import type { MatchDetails } from "../../match/types/match.types";
import { BUCKETS } from "../constants/predictions.constants";
import { useMyPredictions } from "../hooks/useMyPredictions";
import { usePlacePrediction } from "../hooks/usePlacePrediction";

// Predict how many runs an upcoming over will give. The over being bowled is locked.
export function Predict({ matchId, match, onLogin }: { matchId: string; match: MatchDetails; onLogin: () => void }) {
  const { user } = useAuth();
  const mine = useMyPredictions(matchId, !!user);
  const place = usePlacePrediction(matchId);
  const [chosenOver, setChosenOver] = useState<number | null>(null);

  const open = findOpenOver(match.score, match.recent.at(-1));
  const lastOver = match.match.oversPerInnings - 1;
  const overs = Array.from({ length: Math.max(0, lastOver - open.over + 1) }, (_, i) => open.over + i);
  const over = chosenOver !== null && overs.includes(chosenOver) ? chosenOver : overs[0];

  return (
    <div className="stack">
      <section className="card">
        <h2>Predict the runs in an over</h2>
        <p className="muted">10 points for the right range, 3 for the next one to it. An over locks when its first ball is bowled.</p>

        {!user ? (
          <p>
            <button className="primary" onClick={onLogin}>
              Log in to predict
            </button>
          </p>
        ) : overs.length === 0 ? (
          <p className="empty">No more overs to predict in this innings. The next innings opens soon.</p>
        ) : (
          <>
            <label className="field">
              Over (innings {open.innings})
              <select value={over} onChange={(event) => setChosenOver(Number(event.target.value))}>
                {overs.map((value) => (
                  <option key={value} value={value}>
                    Over {value} ({value}.0 – {value}.5)
                  </option>
                ))}
              </select>
            </label>
            <div className="buckets" role="group" aria-label="Pick a range">
              {BUCKETS.map((bucket) => (
                <button key={bucket.value} disabled={place.isPending} onClick={() => place.mutate({ innings: open.innings, over, bucket: bucket.value })}>
                  {bucket.label}
                </button>
              ))}
            </div>
            <div aria-live="polite">
              {place.isSuccess && <p className="ok">Prediction saved: {place.data.prediction.bucket} for over {place.data.prediction.over}.</p>}
              {place.isError && <p className="error">{place.error.message}</p>}
            </div>
          </>
        )}
      </section>

      {user && (
        <section className="card">
          <h2>My predictions</h2>
          {mine.isPending ? (
            <p className="muted">Loading…</p>
          ) : mine.data!.predictions.length === 0 ? (
            <p className="empty">You have not predicted yet.</p>
          ) : (
            <ul className="plain">
              {mine.data!.predictions.map((p) => (
                <li key={`${p.cycle}-${p.innings}-${p.over}`} className="row">
                  <span>
                    Innings {p.innings}, over {p.over}: <strong>{p.bucket}</strong>
                  </span>
                  <span className={p.points === null ? "muted" : p.points > 0 ? "ok" : "muted"}>{p.points === null ? "waiting" : `+${p.points}`}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
