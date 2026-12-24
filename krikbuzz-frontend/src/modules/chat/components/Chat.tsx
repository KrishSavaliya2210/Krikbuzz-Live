import { useState, type FormEvent } from "react";
import { useScrollToBottom } from "../../../hooks/useScrollToBottom";
import { useAuth } from "../../auth/hooks/useAuth";
import { MAX_CHAT_LENGTH } from "../constants/chat.constants";
import { useChatHistory } from "../hooks/useChatHistory";
import { useSendChat } from "../hooks/useSendChat";
import { chatErrorText } from "../lib/chatErrors";

// Fan chat. New messages arrive over the WebSocket and are put in the cache by useMatchSocket.
export function Chat({ matchId, onLogin }: { matchId: string; onLogin: () => void }) {
  const { user } = useAuth();
  const history = useChatHistory(matchId);
  const send = useSendChat(matchId);
  const [text, setText] = useState("");
  const messages = history.data?.messages ?? [];
  const listRef = useScrollToBottom<HTMLOListElement>(messages.length);

  function submit(event: FormEvent) {
    event.preventDefault();
    const clean = text.trim();
    if (!clean) return;
    setText(""); // clear at once, so a fast typist is never wiped out when the reply arrives
    send.mutate(clean, { onError: () => setText((current) => current || clean) }); // give the text back if it failed
  }

  const errorText = chatErrorText(send.error);

  return (
    <section className="card chat">
      <h2>Fan chat</h2>
      {history.isPending ? (
        <p className="muted">Loading…</p>
      ) : messages.length === 0 ? (
        <p className="empty">No messages yet. Say hello!</p>
      ) : (
        <ol className="messages" ref={listRef} role="log" aria-live="polite" aria-label="Chat messages">
          {messages.map((message) => (
            <li key={message.id} className={message.userId === user?.id ? "mine" : ""}>
              <strong>{message.name}</strong> <span>{message.text}</span>
            </li>
          ))}
        </ol>
      )}

      {user ? (
        <form onSubmit={submit} className="inline-form">
          <label className="sr-only" htmlFor="chat-text">
            Message
          </label>
          <input id="chat-text" value={text} onChange={(event) => setText(event.target.value)} maxLength={MAX_CHAT_LENGTH} placeholder="Say something…" autoComplete="off" />
          <button className="primary" disabled={send.isPending || !text.trim()}>
            Send
          </button>
        </form>
      ) : (
        <button className="primary" onClick={onLogin}>
          Log in to chat
        </button>
      )}
      <div aria-live="polite">{errorText && <p className="error">{errorText}</p>}</div>
    </section>
  );
}
