import { useAuth } from "../../auth/hooks/useAuth";
import { SIM_ACTIONS } from "../constants/admin.constants";
import { useSimulate } from "../hooks/useSimulate";

// Simulator controls. Only admins see them (the server also checks the role, so this is just for convenience).
export function AdminControls({ matchId }: { matchId: string }) {
  const { user } = useAuth();
  const simulate = useSimulate(matchId);

  if (user?.role !== "admin") return null;

  return (
    <section className="card" aria-label="Admin controls">
      <h2>
        Admin: match simulator <span className="tag">admin</span>
      </h2>
      <div className="admin-actions">
        {SIM_ACTIONS.map(({ action, label, help }) => (
          <button key={action} title={help} disabled={simulate.isPending} onClick={() => simulate.mutate(action)}>
            {label}
          </button>
        ))}
      </div>
      <div aria-live="polite">
        {simulate.isSuccess && <p className="ok">Done: {simulate.data.action}. It takes effect on the next tick.</p>}
        {simulate.isError && <p className="error">{simulate.error.message}</p>}
      </div>
    </section>
  );
}
