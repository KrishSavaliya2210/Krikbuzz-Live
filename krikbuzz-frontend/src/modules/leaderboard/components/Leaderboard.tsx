import { useLeaderboard } from "../hooks/useLeaderboard";
import { useAuth } from "../../auth/hooks/useAuth";

// Prediction points. The server pushes a new table at the end of every over.
export function Leaderboard({ matchId }: { matchId: string }) {
  const { user } = useAuth();
  const { data, isPending, isError, error } = useLeaderboard(matchId);

  if (isPending) return <p className="muted">Loading…</p>;
  if (isError) return <p className="error">{error.message}</p>;
  if (data.leaderboard.length === 0) return <p className="empty">No points yet. Predict an over and check back when it ends.</p>;

  return (
    <section className="card">
      <h2>Leaderboard</h2>
      <table className="table">
        <thead>
          <tr>
            <th scope="col">#</th>
            <th scope="col">Fan</th>
            <th scope="col">Points</th>
            <th scope="col">Right</th>
          </tr>
        </thead>
        <tbody>
          {data.leaderboard.map((row) => (
            <tr key={row.userId} className={row.userId === user?.id ? "me" : ""}>
              <td>{row.rank}</td>
              <td>{row.name}</td>
              <td>{row.points}</td>
              <td>
                {row.correct}/{row.predictions}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
