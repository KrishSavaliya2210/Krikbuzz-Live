import { PageHeader } from "../components/PageHeader";
import { Leaderboard } from "../modules/leaderboard/components/Leaderboard";
import { PointsGuide } from "../modules/leaderboard/components/PointsGuide";
import { MATCH_ID } from "../modules/match/constants/match.constants";

export default function LeaderboardPage() {
  return (
    <div className="stack">
      <PageHeader title="Leaderboard" intro="Fans ranked by their prediction points. It updates by itself at the end of every over." />
      <div className="layout-2">
        <div className="col-side stack">
          <PointsGuide />
        </div>
        <div className="col-main">
          <Leaderboard matchId={MATCH_ID} />
        </div>
      </div>
    </div>
  );
}
