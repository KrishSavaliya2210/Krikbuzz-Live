import { PageHeader } from "../components/PageHeader";
import { useMatchContext } from "../hooks/useMatchContext";
import { Chat } from "../modules/chat/components/Chat";
import { MiniScore } from "../modules/match/components/MiniScore";
import { MATCH_ID } from "../modules/match/constants/match.constants";

export default function ChatPage() {
  const { match, openLogin } = useMatchContext();
  return (
    <div className="stack">
      <PageHeader title="Fan chat" intro="Talk about the match with other fans, live. Messages appear for everyone straight away." />
      <div className="layout-2">
        <div className="col-side stack">
          <MiniScore details={match} />
          <section className="card" aria-label="Chat rules">
            <h2>Chat rules</h2>
            <ul className="rules small">
              <li>You can send 5 messages every 10 seconds.</li>
              <li>Be kind: abusive messages are blocked automatically.</li>
              <li>You can read the chat without an account. Log in to write.</li>
            </ul>
          </section>
        </div>
        <div className="col-main">
          <Chat matchId={MATCH_ID} onLogin={openLogin} />
        </div>
      </div>
    </div>
  );
}
