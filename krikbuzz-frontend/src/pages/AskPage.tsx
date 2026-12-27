import { PageHeader } from "../components/PageHeader";
import { useMatchContext } from "../hooks/useMatchContext";
import { Ask } from "../modules/ask/components/Ask";
import { CAN_ANSWER, CANNOT_ANSWER } from "../modules/ask/constants/ask.constants";
import { MiniScore } from "../modules/match/components/MiniScore";
import { MATCH_ID } from "../modules/match/constants/match.constants";

export default function AskPage() {
  const { match } = useMatchContext();
  return (
    <div className="stack">
      <PageHeader title="Ask the match" intro="Ask a question in plain English. Every number in the answer comes from this match's real data, never from a guess." />
      <div className="layout-2">
        <div className="col-side stack">
          <MiniScore details={match} />
          <section className="card" aria-label="What you can ask">
            <h2>I can answer</h2>
            <ul className="tick-list">{CAN_ANSWER.map((item) => <li key={item}>{item}</li>)}</ul>
          </section>
          <section className="card" aria-label="What I will not answer">
            <h2>I will not answer</h2>
            <ul className="cross-list">{CANNOT_ANSWER.map((item) => <li key={item}>{item}</li>)}</ul>
          </section>
        </div>
        <div className="col-main">
          <Ask matchId={MATCH_ID} />
        </div>
      </div>
    </div>
  );
}
