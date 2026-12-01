import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Icon, Spinner, StatusBadge } from "../components/ui";

export default function AuthPage({ mode }) {
  const isLogin = mode === "login";
  const { login, signup } = useAuth();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError("");
    if (!isLogin && form.password.length < 8) {
      setError("Use a password with at least 8 characters.");
      return;
    }
    setBusy(true);
    try {
      if (isLogin) await login(form.email, form.password);
      else await signup(form.name, form.email, form.password);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  };

  return (
    <div className="auth">
      <section className="auth-intro">
        <div className="brand">
          <span className="brand-mark"><Icon name="shield" size={18} /></span>
          <span>Guarded Chat</span>
        </div>
        <div>
          <h1>Chat with a model that checks every message first.</h1>
          <p className="muted">
            Input Guard screens each prompt for injection attempts before it reaches the model,
            and the output scanner checks each reply before you see it.
          </p>
          <ul className="legend">
            <li><StatusBadge status="allow" /><span>Passes through to the model</span></li>
            <li><StatusBadge status="flag" /><span>Suspicious, logged for review</span></li>
            <li><StatusBadge status="block" /><span>Stopped before reaching the model</span></li>
          </ul>
        </div>
      </section>

      <section className="auth-form-wrap">
        <form className="auth-form" onSubmit={submit} noValidate>
          <h2>{isLogin ? "Sign in" : "Create your account"}</h2>

          {!isLogin && (
            <label className="field">
              <span>Name</span>
              <input value={form.name} onChange={set("name")} autoComplete="name" required minLength={2} />
            </label>
          )}
          <label className="field">
            <span>Email</span>
            <input type="email" value={form.email} onChange={set("email")} autoComplete="email" required />
          </label>
          <label className="field">
            <span>Password</span>
            <input
              type="password" value={form.password} onChange={set("password")} required
              autoComplete={isLogin ? "current-password" : "new-password"}
            />
            {!isLogin && <small className="muted">At least 8 characters.</small>}
          </label>

          {error && <div className="form-error" role="alert">{error}</div>}

          <button className="btn primary wide" disabled={busy}>
            {busy ? <Spinner size={16} /> : isLogin ? "Sign in" : "Create account"}
          </button>

          <p className="muted switch">
            {isLogin ? "New here?" : "Already have an account?"}{" "}
            <Link to={isLogin ? "/signup" : "/login"}>{isLogin ? "Create an account" : "Sign in"}</Link>
          </p>
        </form>
      </section>
    </div>
  );
}
