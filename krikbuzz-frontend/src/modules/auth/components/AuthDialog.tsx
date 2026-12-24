import { useEffect, useRef, useState, type FormEvent } from "react";
import { useLogin } from "../hooks/useLogin";
import { useSignup } from "../hooks/useSignup";

// Login / sign up in a native <dialog>: it traps focus and closes with Escape by itself.
export function AuthDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const login = useLogin();
  const signup = useSignup();
  const mutation = mode === "login" ? login : signup;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  function submit(event: FormEvent) {
    event.preventDefault();
    const body = mode === "login" ? { email: form.email, password: form.password } : form;
    mutation.mutate(body, { onSuccess: onClose });
  }

  return (
    <dialog ref={ref} onClose={onClose} aria-labelledby="auth-title">
      <form onSubmit={submit} className="auth">
        <h2 id="auth-title">{mode === "login" ? "Log in" : "Create account"}</h2>

        {mode === "signup" && (
          <label className="field">
            Name
            <input required value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} autoComplete="name" />
          </label>
        )}
        <label className="field">
          Email
          <input required type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} autoComplete="email" />
        </label>
        <label className="field">
          Password
          <input
            required
            type="password"
            minLength={6}
            value={form.password}
            onChange={(event) => setForm({ ...form, password: event.target.value })}
            autoComplete={mode === "login" ? "current-password" : "new-password"}
          />
        </label>

        <div aria-live="polite">{mutation.isError && <p className="error">{mutation.error.message}</p>}</div>

        <div className="row">
          <button type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="primary" disabled={mutation.isPending}>
            {mutation.isPending ? "Please wait…" : mode === "login" ? "Log in" : "Sign up"}
          </button>
        </div>
        <button type="button" className="link" onClick={() => { setMode(mode === "login" ? "signup" : "login"); login.reset(); signup.reset(); }}>
          {mode === "login" ? "New here? Create an account" : "Have an account? Log in"}
        </button>
      </form>
    </dialog>
  );
}
