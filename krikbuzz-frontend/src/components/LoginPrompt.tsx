import { Icon } from "./Icon";

// Shown instead of a form when the visitor is not logged in.
export function LoginPrompt({ text, onLogin }: { text: string; onLogin: () => void }) {
  return (
    <div className="login-prompt">
      <Icon name="lock" size={28} />
      <p>{text}</p>
      <button className="primary" onClick={onLogin}>
        Log in or sign up
      </button>
    </div>
  );
}
