import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { Icon, type IconName } from "../components/Icon";
import { useOnlineStatus } from "../hooks/useOnlineStatus";
import { Avatar } from "../components/Avatar";
import { ThemeToggle } from "../components/ThemeToggle";
import { AuthDialog } from "../modules/auth/components/AuthDialog";
import { useAuth } from "../modules/auth/hooks/useAuth";
import { ScoreBug } from "../modules/match/components/ScoreBug";
import { OfflineScorecard } from "../modules/match/components/OfflineScorecard";
import { MATCH_ID, STATUS_TEXT } from "../modules/match/constants/match.constants";
import { useMatch } from "../modules/match/hooks/useMatch";
import { useMatchSocket } from "../modules/match/hooks/useMatchSocket";
import { loadScorecard, saveScorecard } from "../modules/match/lib/savedScorecard";

const NAV: { to: string; label: string; icon: IconName; end?: boolean }[] = [
  { to: "/", label: "Live", icon: "live", end: true },
  { to: "/predict", label: "Predict", icon: "predict" },
  { to: "/leaderboard", label: "Board", icon: "board" },
  { to: "/chat", label: "Chat", icon: "chat" },
  { to: "/ask", label: "Ask", icon: "ask" },
];

// The frame around every page: header, navigation, and the live connection (kept open while you move between pages).
export default function MatchLayout() {
  const { user, logout } = useAuth();
  const match = useMatch(MATCH_ID);
  const status = useMatchSocket(MATCH_ID, match.data?.lastSeq ?? null);
  const online = useOnlineStatus();
  const [loginOpen, setLoginOpen] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  // Keep the latest scorecard on the device, so the app can show it with no network.
  useEffect(() => {
    if (match.data) saveScorecard(MATCH_ID, match.data);
  }, [match.data]);

  // No live data and no way to get it: show the saved scorecard instead.
  const showSaved = !match.data && (!online || match.isError);
  const reason = online ? (match.error?.message ?? "Cannot reach the server.") : "You are offline.";
  const pill = online ? status : "failed";

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <header className="site-header">
        <Link to="/" className="brand" aria-label="Krikbuzz Live home">
          <span className="brand-mark" aria-hidden="true">K</span>
          <span className="brand-text">
            Krikbuzz <span className="brand-live">Live</span>
          </span>
        </Link>

        <nav className="main-nav" aria-label="Main">
          {NAV.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end}>
              <Icon name={item.icon} />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="header-right">
          {match.data && pathname !== "/" && <ScoreBug details={match.data} />}
          <span className={`status ${pill}`} role="status">
            <span className="dot" aria-hidden="true" /> <span className="status-text">{online ? STATUS_TEXT[status] : "Offline"}</span>
          </span>
          <ThemeToggle />
          {user ? (
            <div className="user-box">
              <Avatar name={user.name} size={32} />
              <span className="hide-small">{user.name}</span>
              <button onClick={logout}>Log out</button>
            </div>
          ) : (
            <button className="primary" onClick={() => setLoginOpen(true)}>
              Log in
            </button>
          )}
        </div>
      </header>

      <main id="main" className="page">
        {match.isPending && online && <p className="muted center" role="status">Loading the match…</p>}
        {showSaved && <OfflineScorecard saved={loadScorecard(MATCH_ID)} reason={reason} onRetry={() => match.refetch()} />}
        {match.data && !online && (
          <p className="banner warn" role="status">
            You are offline. The score may be out of date. It updates again when you reconnect.
          </p>
        )}
        {match.data && <Outlet context={{ match: match.data, openLogin: () => setLoginOpen(true) }} />}
      </main>

      <footer className="site-footer">
        <p>Krikbuzz Live runs a demo match: every team, player and ball is made up, and a new ball arrives about every 2 seconds.</p>
      </footer>

      <AuthDialog open={loginOpen} onClose={() => setLoginOpen(false)} />
    </>
  );
}
