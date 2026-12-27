import { HowItWorks } from "../components/HowItWorks";
import { PageHeader } from "../components/PageHeader";
import { useMatchContext } from "../hooks/useMatchContext";
import { MATCH_ID } from "../modules/match/constants/match.constants";
import { MiniScore } from "../modules/match/components/MiniScore";
import { MyPredictions } from "../modules/predictions/components/MyPredictions";
import { PredictForm } from "../modules/predictions/components/PredictForm";
import { PREDICTION_STEPS } from "../modules/predictions/constants/predictions.constants";

export default function PredictPage() {
  const { match, openLogin } = useMatchContext();
  return (
    <div className="stack">
      <PageHeader title="Predict the next over" intro="Guess how many runs an over will give before it is bowled. Be right and you climb the leaderboard." />
      <div className="layout-2">
        <div className="col-side stack">
          <HowItWorks steps={PREDICTION_STEPS} />
          <MiniScore details={match} />
        </div>
        <div className="col-main stack">
          <PredictForm matchId={MATCH_ID} details={match} onLogin={openLogin} />
          <MyPredictions matchId={MATCH_ID} />
        </div>
      </div>
    </div>
  );
}
