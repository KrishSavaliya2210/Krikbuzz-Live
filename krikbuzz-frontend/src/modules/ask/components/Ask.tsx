import { useState, type FormEvent } from "react";
import { Icon } from "../../../components/Icon";
import { useScrollToBottom } from "../../../hooks/useScrollToBottom";
import { MAX_QUESTION_LENGTH, QUESTION_IDEAS, SOURCE_TEXT } from "../constants/ask.constants";
import { useAsk } from "../hooks/useAsk";
import { useAskHistory } from "../hooks/useAskHistory";

// Ask the match: a conversation. Answers use only the match's data, anything else is politely refused.
export function Ask({ matchId }: { matchId: string }) {
  const ask = useAsk(matchId);
  const { items, add, clear } = useAskHistory();
  const [question, setQuestion] = useState("");
  const [pendingQuestion, setPendingQuestion] = useState<string | null>(null);
  const listRef = useScrollToBottom<HTMLDivElement>(items.length + (pendingQuestion ? 1 : 0));

  function run(text: string) {
    const clean = text.trim();
    if (!clean || ask.isPending) return;
    setPendingQuestion(clean);
    setQuestion("");
    ask.mutate(clean, {
      onSuccess: (answer) => add(clean, answer),
      onError: () => setQuestion((current) => current || clean), // give the text back so nothing is lost
      onSettled: () => setPendingQuestion(null),
    });
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    run(question);
  }

  return (
    <section className="ask-card" aria-label="Ask the match">
      <div className="ask-thread" ref={listRef} role="log" aria-live="polite" aria-label="Questions and answers">
        {items.length === 0 && !pendingQuestion ? (
          <div className="ask-welcome">
            <Icon name="ask" size={36} />
            <p><strong>Ask anything about this match</strong></p>
            <p className="muted">Tap a question below or type your own.</p>
          </div>
        ) : (
          <>
            {items.map((item) => (
              <div key={item.id} className="qa-pair">
                <p className="q-bubble">{item.question}</p>
                <div className={`a-bubble ${item.answer.source}`}>
                  <p>{item.answer.answer}</p>
                  <p className="a-source small">{SOURCE_TEXT[item.answer.source]}</p>
                </div>
              </div>
            ))}
            {pendingQuestion && (
              <div className="qa-pair">
                <p className="q-bubble">{pendingQuestion}</p>
                <div className="a-bubble thinking">
                  <p className="muted">Checking the scorecard…</p>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      <div className="ask-footer">
        <div className="chips" aria-label="Question ideas">
          {QUESTION_IDEAS.slice(0, items.length > 0 ? 3 : QUESTION_IDEAS.length).map((idea) => ( // fewer chips once the conversation has started, to leave room for it
            <button key={idea} type="button" className="chip" onClick={() => run(idea)} disabled={ask.isPending}>
              {idea}
            </button>
          ))}
        </div>
        <div aria-live="polite">{ask.isError && <p className="banner error">{ask.error.message}</p>}</div>
        <form onSubmit={submit} className="chat-form">
          <label className="sr-only" htmlFor="ask-text">
            Your question
          </label>
          <input id="ask-text" value={question} onChange={(event) => setQuestion(event.target.value)} maxLength={MAX_QUESTION_LENGTH} placeholder="Ask about the match…" autoComplete="off" />
          <button className="primary icon-button" disabled={ask.isPending || !question.trim()} aria-label="Ask">
            <Icon name="send" size={20} />
          </button>
        </form>
        {items.length > 0 && (
          <button type="button" className="link small" onClick={clear}>
            Clear conversation
          </button>
        )}
      </div>
    </section>
  );
}
