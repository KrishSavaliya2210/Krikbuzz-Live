import { useState } from "react";
import { Icon } from "../../../components/Icon";
import { LoginPrompt } from "../../../components/LoginPrompt";
import { useAuth } from "../../auth/hooks/useAuth";
import type { MatchDetails } from "../../match/types/match.types";
import { BUCKETS } from "../constants/predictions.constants";
import { useMyPredictions } from "../hooks/useMyPredictions";
import { usePlacePrediction } from "../hooks/usePlacePrediction";
import { bucketLabel, findPrediction, joinNumbers, predictionPlan } from "../lib/predictions";
import type { Bucket } from "../types/predictions.types";

// Step by step: choose an over, choose a range, confirm.
export function PredictForm({ matchId, details, onLogin }: { matchId: string; details: MatchDetails; onLogin: () => void }) {
  const { user } = useAuth();
  const mine = useMyPredictions(matchId, !!user);
  const place = usePlacePrediction(matchId);
  const [chosenOver, setChosenOver] = useState<number | null>(null);
  const [bucket, setBucket] = useState<Bucket | null>(null);

  const plan = predictionPlan(details);
  const over = chosenOver !== null && plan.overs.includes(chosenOver) ? chosenOver : plan.overs[0];
  const existing = over === undefined ? undefined : findPrediction(mine.data?.predictions ?? [], plan.cycle, plan.innings, over);

  const situation = plan.inningsBreak
    ? `Innings break. Innings ${plan.innings} is about to start, so all its overs are open.`
    : plan.lockedThrough === null
      ? "The match is about to start. Every over is open."
      : plan.overs.length === 0
        ? `Over ${plan.lockedThrough + 1} is being played and it is the last over of this innings, so there is nothing left to predict until the next innings starts.`
        : `Over ${plan.lockedThrough + 1} is being played, so it is locked. You can predict ${plan.overs.length === 1 ? "over" : "overs"} ${joinNumbers(plan.overs.map((o) => o + 1))}.`;

  return (
    <section className="card" aria-labelledby="predict-title">
      <h2 id="predict-title">Make your prediction</h2>
      <p className="muted">{situation}</p>

      {!user ? (
        <LoginPrompt text="Log in to save your prediction and appear on the leaderboard." onLogin={onLogin} />
      ) : plan.overs.length === 0 ? (
        <p className="empty">No overs left to predict in this innings. The next innings opens soon.</p>
      ) : (
        <form
          className="stack"
          onSubmit={(event) => {
            event.preventDefault();
            if (bucket) place.mutate({ innings: plan.innings, over, bucket });
          }}
        >
          <fieldset className="choice-group">
            <legend>
              <span className="step-no">1</span> Which over? <span className="muted small">(innings {plan.innings})</span>
            </legend>
            <div className="pills">
              {plan.overs.map((value) => {
                const done = findPrediction(mine.data?.predictions ?? [], plan.cycle, plan.innings, value);
                return (
                  <label key={value} className="pill">
                    <input type="radio" name="over" checked={over === value} onChange={() => { setChosenOver(value); place.reset(); }} />
                    <span>
                      Over {value + 1}
                      <small>
                        {value}.1 – {value}.6
                      </small>
                      {done && <em><Icon name="check" size={14} /> {done.bucket}</em>}
                    </span>
                  </label>
                );
              })}
            </div>
          </fieldset>

          <fieldset className="choice-group">
            <legend>
              <span className="step-no">2</span> How many runs will the over give?
            </legend>
            <div className="bucket-cards">
              {BUCKETS.map((option) => (
                <label key={option.value} className="bucket-card">
                  <input type="radio" name="bucket" checked={bucket === option.value} onChange={() => { setBucket(option.value); place.reset(); }} disabled={!!existing} />
                  <span>
                    <strong>{option.range}</strong>
                    <b>{option.title}</b>
                    <small>{option.hint}</small>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <div aria-live="polite">
            {existing && (
              <p className="banner info">
                You already predicted <strong>{bucketLabel(existing.bucket)}</strong> for over {over + 1}. A prediction cannot be changed.
              </p>
            )}
            {place.isSuccess && (
              <p className="banner ok">
                <Icon name="check" size={18} /> Saved! You predicted {bucketLabel(place.data.prediction.bucket)} for over {place.data.prediction.over + 1}. Points arrive when the over ends.
              </p>
            )}
            {place.isError && <p className="banner error">{place.error.message}</p>}
          </div>

          <button className="primary wide" disabled={!bucket || !!existing || place.isPending}>
            {place.isPending ? "Saving…" : bucket ? `Lock in ${bucketLabel(bucket)} for over ${over + 1}` : "Choose a range to continue"}
          </button>
        </form>
      )}
    </section>
  );
}
