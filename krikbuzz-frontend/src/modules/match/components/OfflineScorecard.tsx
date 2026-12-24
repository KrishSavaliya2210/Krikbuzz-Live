import type { MatchDetails } from "../types/match.types";
import { Scoreboard } from "./Scoreboard";

// Shown when the live data cannot be reached: the last scorecard we saved, clearly marked as old.
export function OfflineScorecard({ saved, reason, onRetry }: { saved: { savedAt: number; data: MatchDetails } | null; reason: string; onRetry: () => void }) {
  if (!saved) {
    return (
      <div className="card" role="alert">
        <p className="error">{reason} No saved scorecard yet.</p>
        <p className="muted small">Open the app once with a connection and the latest score will be saved for next time.</p>
        <button onClick={onRetry}>Try again</button>
      </div>
    );
  }
  const time = new Date(saved.savedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  return (
    <>
      <div className="card offline" role="status">
        <p>
          <strong>{reason}</strong> Showing the scorecard saved at {time}.
        </p>
        <button onClick={onRetry}>Try again</button>
      </div>
      <Scoreboard title={saved.data.match.title} score={saved.data.score} recent={saved.data.recent} />
    </>
  );
}
