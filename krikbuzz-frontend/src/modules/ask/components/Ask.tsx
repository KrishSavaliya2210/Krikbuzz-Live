import { useState, type FormEvent } from "react";
import { MAX_QUESTION_LENGTH, QUESTION_IDEAS } from "../constants/ask.constants";
import { useAsk } from "../hooks/useAsk";
import type { AskAnswer } from "../types/ask.types";

// Ask the match: answers come from the real match data, and anything else is politely refused.
export function Ask({ matchId }: { matchId: string }) {
  const ask = useAsk(matchId);
  const [question, setQuestion] = useState("");
  const [history, setHistory] = useState<{ question: string; answer: AskAnswer }[]>([]);

  function run(text: string) {
    const clean = text.trim();
    if (!clean || ask.isPending) return;
    ask.mutate(clean, {
      onSuccess: (answer) => {
        setHistory((old) => [{ question: clean, answer }, ...old].slice(0, 20));
        setQuestion("");
      },
    });
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    run(question);
  }

  return (
    <section className="card">
      <h2>Ask the match</h2>
      <p className="muted">Answers use only this match's data. If it is not in the data, I will say so.</p>

      <div className="chips">
        {QUESTION_IDEAS.map((idea) => (
          <button key={idea} className="chip" onClick={() => run(idea)} disabled={ask.isPending}>
            {idea}
          </button>
        ))}
      </div>

      <form onSubmit={submit} className="inline-form">
        <label className="sr-only" htmlFor="ask-text">
          Your question
        </label>
        <input id="ask-text" value={question} onChange={(event) => setQuestion(event.target.value)} maxLength={MAX_QUESTION_LENGTH} placeholder="Ask anything about this match…" />
        <button className="primary" disabled={ask.isPending || !question.trim()}>
          {ask.isPending ? "Asking…" : "Ask"}
        </button>
      </form>

      <div aria-live="polite">{ask.isError && <p className="error">{ask.error.message}</p>}</div>

      <ul className="plain qa">
        {history.map((item, index) => (
          <li key={index}>
            <p className="q">{item.question}</p>
            <p className={item.answer.source === "refused" ? "a refused" : "a"}>{item.answer.answer}</p>
            <p className="muted small">{item.answer.source === "refused" ? "Not in the match data" : "From the match data"}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
