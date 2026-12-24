import { useEffect, useState } from "react";
import { Tabs } from "../components/Tabs";
import { useOnlineStatus } from "../hooks/useOnlineStatus";
import { AdminControls } from "../modules/admin/components/AdminControls";
import { Ask } from "../modules/ask/components/Ask";
import { AuthDialog } from "../modules/auth/components/AuthDialog";
import { useAuth } from "../modules/auth/hooks/useAuth";
import { Chat } from "../modules/chat/components/Chat";
import { Leaderboard } from "../modules/leaderboard/components/Leaderboard";
import { BallFeed } from "../modules/match/components/BallFeed";
import { OfflineScorecard } from "../modules/match/components/OfflineScorecard";
import { Scoreboard } from "../modules/match/components/Scoreboard";
import { MATCH_ID, MATCH_TABS, STATUS_TEXT } from "../modules/match/constants/match.constants";
import { useMatch } from "../modules/match/hooks/useMatch";
import { useMatchSocket } from "../modules/match/hooks/useMatchSocket";
import { loadScorecard, saveScorecard } from "../modules/match/lib/savedScorecard";
import { Predict } from "../modules/predictions/components/Predict";

export default function MatchPage() {
  const { user, logout } = useAuth();
  const match = useMatch(MATCH_ID);
  const status = useMatchSocket(MATCH_ID, match.data?.lastSeq ?? null);
  const [tab, setTab] = useState("live");
  const [loginOpen, setLoginOpen] = useState(false);
  const online = useOnlineStatus();

  // Keep the latest scorecard on the device, so the app can show it with no network.
  useEffect(() => {
    if (match.data) saveScorecard(MATCH_ID, match.data);
  }, [match.data]);

  // No live data and no way to get it: show the saved scorecard instead.
  const showSaved = !match.data && (!online || match.isError);
  const reason = online ? (match.error?.message ?? "Cannot reach the server.") : "You are offline.";

  return (
    <>
      <header className="header">
        <h1>Krikbuzz Live</h1>
        <span className={`status ${online ? status : "failed"}`} role="status">
          <span className="dot" aria-hidden="true" /> {online ? STATUS_TEXT[status] : "Offline"}
        </span>
        <div className="grow" />
        {user ? (
          <>
            <span className="muted hide-small">Hi, {user.name}</span>
            <button onClick={logout}>Log out</button>
          </>
        ) : (
          <button className="primary" onClick={() => setLoginOpen(true)}>
            Log in
          </button>
        )}
      </header>

      <main className="page">
        {match.isPending && online && <p className="muted" role="status">Loading the match…</p>}
        {showSaved && <OfflineScorecard saved={loadScorecard(MATCH_ID)} reason={reason} onRetry={() => match.refetch()} />}
        {match.data && !online && (
          <p className="card offline" role="status">
            You are offline. The score may be out of date. It updates again when you reconnect.
          </p>
        )}

        {match.data && (
          <>
            <Scoreboard title={match.data.match.title} score={match.data.score} recent={match.data.recent} />
            <AdminControls matchId={MATCH_ID} />
            <Tabs tabs={MATCH_TABS} active={tab} onChange={setTab}>
              {tab === "live" && <BallFeed matchId={MATCH_ID} balls={match.data.recent} />}
              {tab === "predict" && <Predict matchId={MATCH_ID} match={match.data} onLogin={() => setLoginOpen(true)} />}
              {tab === "board" && <Leaderboard matchId={MATCH_ID} />}
              {tab === "chat" && <Chat matchId={MATCH_ID} onLogin={() => setLoginOpen(true)} />}
              {tab === "ask" && <Ask matchId={MATCH_ID} />}
            </Tabs>
          </>
        )}
      </main>

      <AuthDialog open={loginOpen} onClose={() => setLoginOpen(false)} />
    </>
  );
}
