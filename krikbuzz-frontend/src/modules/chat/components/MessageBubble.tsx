import { Avatar } from "../../../components/Avatar";
import type { ChatMessage } from "../types/chat.types";

const time = (iso: string) => {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
};

// One chat message. Your own messages sit on the right in green.
export function MessageBubble({ message, mine }: { message: ChatMessage; mine: boolean }) {
  return (
    <li className={`msg ${mine ? "mine" : ""}`}>
      {!mine && <Avatar name={message.name} />}
      <div className="bubble">
        <p className="msg-head">
          <strong>{mine ? "You" : message.name}</strong>
          <time dateTime={message.createdAt}>{time(message.createdAt)}</time>
        </p>
        <p className="msg-text">{message.text}</p>
      </div>
    </li>
  );
}
