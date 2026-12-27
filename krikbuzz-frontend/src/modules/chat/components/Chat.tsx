import { useState, type FormEvent } from "react";
import { Icon } from "../../../components/Icon";
import { LoginPrompt } from "../../../components/LoginPrompt";
import { useScrollToBottom } from "../../../hooks/useScrollToBottom";
import { useAuth } from "../../auth/hooks/useAuth";
import { MAX_CHAT_LENGTH } from "../constants/chat.constants";
import { useChatHistory } from "../hooks/useChatHistory";
import { useSendChat } from "../hooks/useSendChat";
import { chatErrorText } from "../lib/chatErrors";
import { MessageBubble } from "./MessageBubble";

// Fan chat. New messages arrive over the WebSocket and are put in the cache by useMatchSocket.
export function Chat({ matchId, onLogin }: { matchId: string; onLogin: () => void }) {
  const { user } = useAuth();
  const history = useChatHistory(matchId);
  const send = useSendChat(matchId);
  const [text, setText] = useState("");
  const [sending, setSending] = useState<string | null>(null); // the message on its way, shown faded until the server accepts it
  const messages = history.data?.messages ?? [];
  const listRef = useScrollToBottom<HTMLOListElement>(messages.length + (sending ? 1 : 0));

  function submit(event: FormEvent) {
    event.preventDefault();
    const clean = text.trim();
    if (!clean) return;
    setText(""); // clear at once, so a fast typist is never wiped out when the reply arrives
    setSending(clean);
    send.mutate(clean, {
      onError: () => setText((current) => current || clean), // give the text back if it failed
      onSettled: () => setSending(null),
    });
  }

  const errorText = chatErrorText(send.error);

  return (
    <section className="chat-card" aria-label="Fan chat">
      {history.isPending ? (
        <p className="muted chat-empty" role="status">Loading the conversation…</p>
      ) : history.isError ? (
        <p className="banner error" role="alert">{history.error.message}</p>
      ) : messages.length === 0 && !sending ? (
        <div className="chat-empty">
          <Icon name="chat" size={36} />
          <p><strong>No messages yet</strong></p>
          <p className="muted">Be the first to say something about the match.</p>
        </div>
      ) : (
        <ol className="chat-list" ref={listRef} role="log" aria-live="polite" aria-label="Chat messages">
          {messages.map((message) => (
            <MessageBubble key={message.id} message={message} mine={message.userId === user?.id} />
          ))}
          {sending && (
            <li className="msg mine pending" aria-label="Sending">
              <div className="bubble">
                <p className="msg-head">
                  <strong>You</strong>
                  <span>Sending…</span>
                </p>
                <p className="msg-text">{sending}</p>
              </div>
            </li>
          )}
        </ol>
      )}

      <div className="chat-footer">
        <div aria-live="polite">{errorText && <p className="banner error">{errorText}</p>}</div>
        {user ? (
          <form onSubmit={submit} className="chat-form">
            <label className="sr-only" htmlFor="chat-text">
              Your message
            </label>
            <input id="chat-text" value={text} onChange={(event) => setText(event.target.value)} maxLength={MAX_CHAT_LENGTH} placeholder="Write a message…" autoComplete="off" />
            <button className="primary icon-button" disabled={send.isPending || !text.trim()} aria-label="Send message">
              <Icon name="send" size={20} />
            </button>
            <p className="chat-count muted small" aria-hidden="true">
              {text.length}/{MAX_CHAT_LENGTH}
            </p>
          </form>
        ) : (
          <LoginPrompt text="Log in to join the conversation. You can read the chat without an account." onLogin={onLogin} />
        )}
      </div>
    </section>
  );
}
