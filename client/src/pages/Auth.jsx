import { ArrowLeft, Eye, EyeOff, Orbit } from "lucide-react";
import { useState } from "react";
import { useAuth } from "../context/AuthContext.jsx";
import { InlineLoader } from "../components/Loaders.jsx";
import { api } from "../lib/api.js";
import { Link, useNavigate } from "../lib/router.jsx";

export function AuthPage({ mode = "login" }) {
  const navigate = useNavigate();
  const { login, register } = useAuth();
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [forgot, setForgot] = useState(false);
  const [form, setForm] = useState({ name: "", email: "", password: "", confirmPassword: "", role: "attendee", consent: false });

  const updateField = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
    setFieldErrors((current) => ({ ...current, [field]: "" }));
    setMessage("");
  };

  const validate = () => {
    const errors = {};
    if (!form.email.trim()) errors.email = "Enter your email address.";
    if (!forgot && !form.password) errors.password = "Enter your password.";
    if (mode === "register" && !forgot) {
      if (form.name.trim().length < 2) errors.name = "Enter at least 2 characters for your name.";
      if (form.password.length < 8) errors.password = "Use at least 8 characters.";
      else if (!/[A-Z]/.test(form.password)) errors.password = "Include at least one uppercase letter.";
      else if (!/[0-9]/.test(form.password)) errors.password = "Include at least one number.";
      if (form.confirmPassword !== form.password) errors.confirmPassword = "Passwords do not match.";
      if (!form.consent) errors.consent = "You must accept consent before creating an account.";
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!validate()) {
      setMessage("Please fix the highlighted fields.");
      return;
    }
    setBusy(true);
    setMessage("");
    setFieldErrors({});
    try {
      if (forgot) {
        await api("/auth/forgot-password", { method: "POST", body: { email: form.email.trim() } });
        setMessage("If that account exists, reset instructions are ready.");
      } else {
        await (mode === "login"
          ? login({ email: form.email.trim(), password: form.password })
          : register({ name: form.name.trim(), email: form.email.trim(), password: form.password, role: form.role, consent: form.consent }));
        navigate("/dashboard");
      }
    } catch (error) {
      const errors = Object.fromEntries((error.details || []).map((item) => [item.field, item.message]));
      setFieldErrors(errors);
      setMessage(error.status === 409 ? "This email already has an account. Please sign in instead." : error.message);
    } finally { setBusy(false); }
  };

  const passwordRules = {
    length: form.password.length >= 8,
    uppercase: /[A-Z]/.test(form.password),
    number: /[0-9]/.test(form.password)
  };

  return (
    <main className="auth-shell">
      <section className="auth-story">
        <Link to="/" className="brand light-brand"><span className="brand-mark"><Orbit size={21} /></span>EventSphere</Link>
        <div><span className="kicker">One shared rhythm</span><h1>Bring every expo moment into focus.</h1><p>Coordinate spaces, people and programs without losing the big picture.</p></div>
        <blockquote>“The room feels calmer when everyone knows what changed — and what happens next.”<cite>Event operations team</cite></blockquote>
      </section>
      <section className="auth-panel">
        <Link to="/" className="back-link"><ArrowLeft size={17} /> Back to EventSphere</Link>
        <div className="auth-form-wrap">
          <span className="kicker">{forgot ? "Account recovery" : mode === "login" ? "Welcome back" : "Join the sphere"}</span>
          <h2>{forgot ? "Reset your password" : mode === "login" ? "Sign in to your workspace" : "Create your account"}</h2>
          <p>{forgot ? "Enter your email and we’ll prepare a secure reset link." : mode === "login" ? "Use your account or one of the demo logins below." : "Choose your role now; your workspace adapts automatically."}</p>
          <form onSubmit={submit} noValidate>
            {mode === "register" && !forgot && <label>Full name<input aria-label="Full name" value={form.name} onChange={(e) => updateField("name", e.target.value)} aria-invalid={Boolean(fieldErrors.name)} required />{fieldErrors.name && <small className="field-error">{fieldErrors.name}</small>}</label>}
            <label>Email address<input type="email" aria-label="Email address" value={form.email} onChange={(e) => updateField("email", e.target.value)} aria-invalid={Boolean(fieldErrors.email)} required />{fieldErrors.email && <small className="field-error">{fieldErrors.email}</small>}</label>
            {!forgot && <label>Password<span className="password-field"><input type={showPassword ? "text" : "password"} aria-label="Password" value={form.password} onChange={(e) => updateField("password", e.target.value)} aria-invalid={Boolean(fieldErrors.password)} aria-describedby={mode === "register" ? "password-rules" : undefined} minLength={mode === "register" ? 8 : undefined} required /><button type="button" onClick={() => setShowPassword(!showPassword)} aria-label={showPassword ? "Hide characters" : "Show characters"}>{showPassword ? <EyeOff /> : <Eye />}</button></span>{fieldErrors.password && <small className="field-error">{fieldErrors.password}</small>}{mode === "register" && <span className="password-rules" id="password-rules"><small className={passwordRules.length ? "valid" : ""}>8+ characters</small><small className={passwordRules.uppercase ? "valid" : ""}>Uppercase letter</small><small className={passwordRules.number ? "valid" : ""}>Number</small></span>}</label>}
            {mode === "register" && !forgot && <>
              <label>Confirm password<input type={showPassword ? "text" : "password"} aria-label="Confirm password" value={form.confirmPassword} onChange={(e) => updateField("confirmPassword", e.target.value)} aria-invalid={Boolean(fieldErrors.confirmPassword)} required />{fieldErrors.confirmPassword && <small className="field-error">{fieldErrors.confirmPassword}</small>}</label>
              <label>Role<select aria-label="Account role" value={form.role} onChange={(e) => updateField("role", e.target.value)}><option value="attendee">Attendee</option><option value="exhibitor">Exhibitor</option><option value="organizer">Organizer / Admin</option></select></label>
              <label className="consent"><input type="checkbox" checked={form.consent} onChange={(e) => updateField("consent", e.target.checked)} aria-invalid={Boolean(fieldErrors.consent)} /> I consent to EventSphere storing my account data to provide the service.{fieldErrors.consent && <small className="field-error">{fieldErrors.consent}</small>}</label>
            </>}
            {message && <div className="form-message" role="status">{message}</div>}
            <button className="button auth-submit" disabled={busy} aria-busy={busy}>
              {busy ? <InlineLoader label={forgot ? "Preparing reset" : mode === "login" ? "Signing in" : "Creating account"} /> : forgot ? "Prepare reset link" : mode === "login" ? "Sign in" : "Create account"}
            </button>
          </form>
          {mode === "login" && !forgot && <button className="forgot-button" onClick={() => setForgot(true)}>Forgot password?</button>}
          {forgot && <button className="forgot-button" onClick={() => { setForgot(false); setMessage(""); }}>Return to sign in</button>}
          {!forgot && <p className="auth-switch">{mode === "login" ? "New to EventSphere?" : "Already have an account?"} <Link to={mode === "login" ? "/register" : "/login"}>{mode === "login" ? "Create account" : "Sign in"}</Link></p>}
          {mode === "login" && !forgot && <div className="demo-box"><strong>Demo access</strong><button type="button" onClick={() => { setForm({ ...form, email: "organizer@eventsphere.dev", password: "Password123!" }); setMessage(""); }}>Organizer</button><button type="button" onClick={() => { setForm({ ...form, email: "exhibitor@eventsphere.dev", password: "Password123!" }); setMessage(""); }}>Exhibitor</button><button type="button" onClick={() => { setForm({ ...form, email: "attendee@eventsphere.dev", password: "Password123!" }); setMessage(""); }}>Attendee</button></div>}
        </div>
      </section>
    </main>
  );
}
