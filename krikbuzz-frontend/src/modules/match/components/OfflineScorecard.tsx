import type { MatchDetails } from "../types/match.types";
import { ScoreCard } from "./ScoreCard";

// Shown when the live data cannot be reached: the last scorecard we saved, clearly marked as old.
export function OfflineScorecard({ saved, reason, onRetry }: { saved: { savedAt: number; data: MatchDetails } | null; reason: string; onRetry: () => void }) {
  if (!saved) {
    return (
      <div className="card" role="alert">
        <h2>{reason}</h2>
        <p className="muted">There is no saved scorecard on this device yet. Open the app once with a connection and the latest score will be saved for next time.</p>
        <button onClick={onRetry}>Try again</button>
      </div>
    );
  }
  const time = new Date(saved.savedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  return (
    <>
      <div className="banner warn" role="status">
        <p>
          <strong>{reason}</strong> Showing the scorecard saved at {time}.
        </p>
        <button onClick={onRetry}>Try again</button>
      </div>
      <ScoreCard details={saved.data} />
    </>
  );
}
