import { Link } from "react-router-dom";
import { Icon, type IconName } from "../components/Icon";
import { usePageTitle } from "../hooks/usePageTitle";
import { useMatchContext } from "../hooks/useMatchContext";
import { AdminControls } from "../modules/admin/components/AdminControls";
import { BallFeed } from "../modules/match/components/BallFeed";
import { InningsSummary } from "../modules/match/components/InningsSummary";
import { LatestBall } from "../modules/match/components/LatestBall";
import { RunsChart } from "../modules/match/components/RunsChart";
import { ScoreCard } from "../modules/match/components/ScoreCard";
import { ThisOver } from "../modules/match/components/ThisOver";
import { MATCH_ID } from "../modules/match/constants/match.constants";

const ACTIONS: { to: string; icon: IconName; title: string; text: string }[] = [
  { to: "/predict", icon: "predict", title: "Predict an over", text: "Guess the runs, earn points" },
  { to: "/leaderboard", icon: "board", title: "Leaderboard", text: "See who is winning" },
  { to: "/chat", icon: "chat", title: "Fan chat", text: "Talk with other fans" },
  { to: "/ask", icon: "ask", title: "Ask the match", text: "Answers from the match data" },
];

// The home page: the live scoreboard on the left, the ball-by-ball feed on the right (stacked on phones).
export default function LivePage() {
  const { match } = useMatchContext();
  usePageTitle("Live scoreboard");

  return (
    <div className="layout-live">
      <h1 className="sr-only">Live scoreboard</h1>
      <div className="live-main stack">
        <ScoreCard details={match} />
        <LatestBall ball={match.recent.at(-1)} />
        <nav className="actions" aria-label="Things to do">
          {ACTIONS.map((action) => (
            <Link key={action.to} to={action.to} className="action-card">
              <Icon name={action.icon} size={26} />
              <span>
                <strong>{action.title}</strong>
                <small>{action.text}</small>
              </span>
            </Link>
          ))}
        </nav>
        <ThisOver details={match} />
        <RunsChart details={match} />
        <InningsSummary matchId={MATCH_ID} cycle={match.score.cycle} />
        <AdminControls matchId={MATCH_ID} />
      </div>
      <aside className="live-feed" aria-label="Ball by ball feed">
        <BallFeed balls={match.recent} />
      </aside>
    </div>
  );
}
