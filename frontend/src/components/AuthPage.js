import { useState } from "react";
import { Activity, ArrowLeft, ArrowRight, LockKeyhole } from "lucide-react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function AuthPage({ mode }) {
  const isRegister = mode === "register";
  const { user, loading, statusError, login, register } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!loading && user) return <Navigate to="/dashboard" replace />;

  const submit = async (event) => {
    event.preventDefault();
    setFormError("");
    setSubmitting(true);
    try {
      if (isRegister) {
        await register({ name, email, password });
      } else {
        await login({ email, password });
      }
      navigate(location.state?.from?.pathname || "/dashboard", { replace: true });
    } catch (error) {
      setFormError(error.response?.data?.error || "We couldn't complete your request. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="auth-page">
      <Link to="/" className="auth-back-link"><ArrowLeft size={15} /> Back to overview</Link>
      <section className="auth-card" aria-labelledby="auth-title">
        <Link className="auth-brand" to="/" aria-label="API Observer home">
          <span className="home-brand-mark"><Activity size={21} strokeWidth={2.5} /></span>
          <span>API<span className="brand-accent">Observer</span></span>
        </Link>
        <span className="auth-kicker"><LockKeyhole size={13} /> YOUR OBSERVABILITY WORKSPACE</span>
        <h1 id="auth-title">{isRegister ? "Create your account" : "Welcome back"}</h1>
        <p className="auth-intro">
          {isRegister
            ? "Create an account to start testing APIs and exploring distributed traces."
            : "Log in to continue to your API testing and observability workspace."}
        </p>
        {statusError && <div className="error-state auth-error" role="alert">{statusError}</div>}
        {formError && <div className="error-state auth-error" role="alert">{formError}</div>}
        <form className="auth-form" onSubmit={submit}>
          {isRegister && (
            <label>
              Name
              <input
                autoComplete="name"
                maxLength={80}
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Your name"
                required
              />
            </label>
          )}
          <label>
            Email address
            <input
              autoComplete="email"
              type="email"
              maxLength={254}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              required
            />
          </label>
          <label>
            Password
            <input
              autoComplete={isRegister ? "new-password" : "current-password"}
              type="password"
              minLength={8}
              maxLength={72}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder={isRegister ? "At least 8 characters" : "Enter your password"}
              required
            />
          </label>
          {isRegister && <p className="auth-password-hint">Use at least 8 characters. Your password is stored securely as a hash.</p>}
          <button className="auth-submit" type="submit" disabled={submitting || loading}>
            {submitting ? "Please wait..." : isRegister ? "Create account" : "Log in"}
            {!submitting && <ArrowRight size={16} />}
          </button>
        </form>
        <p className="auth-switch">
          {isRegister ? "Already have an account?" : "New to API Observer?"}{" "}
          <Link to={isRegister ? "/login" : "/register"}>{isRegister ? "Log in" : "Create an account"}</Link>
        </p>
      </section>
      <p className="auth-footer"><LockKeyhole size={13} /> Your account is protected with secure password hashing and a private session cookie.</p>
    </main>
  );
}
