import { useAuth } from "../../auth/hooks/useAuth";
import { Avatar } from "../../../components/Avatar";
import { useLeaderboard } from "../hooks/useLeaderboard";

const MEDAL = ["Gold", "Silver", "Bronze"];

// Top three on a podium, everyone in a table, and where you stand. The server pushes a new table after every over.
export function Leaderboard({ matchId }: { matchId: string }) {
  const { user } = useAuth();
  const { data, isPending, isError, error } = useLeaderboard(matchId);

  if (isPending) return <p className="muted" role="status">Loading the leaderboard…</p>;
  if (isError) return <p className="banner error" role="alert">{error.message}</p>;

  const rows = data.leaderboard;
  if (rows.length === 0) {
    return (
      <div className="card empty-card">
        <h2>No points yet</h2>
        <p className="muted">Nobody has scored. Predict an over on the Predict page. Points appear here when that over ends.</p>
      </div>
    );
  }

  const me = rows.find((row) => row.userId === user?.id);
  const top = rows.slice(0, 3);

  return (
    <div className="stack">
      {user && (
        <p className="banner info" role="status">
          {me ? (
            <>
              You are <strong>#{me.rank}</strong> with <strong>{me.points} points</strong> ({me.correct} of {me.predictions} right).
            </>
          ) : (
            "You are not on the board yet. Make a prediction to join in."
          )}
        </p>
      )}

      <ol className="podium" aria-label="Top three">
        {top.map((row, index) => (
          <li key={row.userId} className={`podium-card place-${index + 1} ${row.userId === user?.id ? "me" : ""}`}>
            <span className="medal">{MEDAL[index]}</span>
            <Avatar name={row.name} size={48} />
            <strong className="podium-name">{row.name}</strong>
            <span className="podium-points">{row.points}</span>
            <span className="muted small">points</span>
          </li>
        ))}
      </ol>

      <section className="card">
        <h2>All fans</h2>
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">Rank</th>
                <th scope="col">Fan</th>
                <th scope="col" className="num">Points</th>
                <th scope="col" className="num">Right</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.userId} className={row.userId === user?.id ? "me" : ""}>
                  <td><span className={`rank r${Math.min(row.rank, 4)}`}>{row.rank}</span></td>
                  <td>
                    <span className="who">
                      <Avatar name={row.name} size={28} /> {row.name}
                      {row.userId === user?.id && <span className="tag">You</span>}
                    </span>
                  </td>
                  <td className="num"><strong>{row.points}</strong></td>
                  <td className="num">{row.correct}/{row.predictions}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
