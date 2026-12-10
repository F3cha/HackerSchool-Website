import { useState, type FormEvent } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router";
import { ApiError } from "../../api/client";
import { useAuth } from "../../auth/context";
import { AuthCard, FormError, FormNotice, PasswordField, SubmitButton, TextField } from "../../components/AuthForm";
import { useLanguage } from "../../i18n/context";

/** Where to go after logging in: the page that sent the user here (`state.from`), or home. */
export function useReturnTo() {
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from;
  // Only paths inside this site, never a full URL
  return from && from.startsWith("/") && !from.startsWith("//") ? from : "/";
}

export default function Login() {
  const { t } = useLanguage();
  const { user, login, expired } = useAuth();
  const navigate = useNavigate();
  const returnTo = useReturnTo();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Already logged in (e.g. opened /login from a bookmark): nothing to do here.
  // Skipped while submitting so a successful login uses navigate() below.
  if (user && !busy) return <Navigate to={returnTo} replace />;

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login(email, password);
      navigate(returnTo, { replace: true });
    } catch (err) {
      setError(loginError(err, t));
      setBusy(false);
    }
  };

  return (
    <AuthCard
      title={t.auth.loginTitle}
      intro={t.auth.loginIntro}
      footer={
        <>
          {t.auth.noAccount}{" "}
          <Link to="/register" state={{ from: returnTo }}>
            {t.auth.registerLink}
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-5">
        {expired && !error && <FormNotice>{t.auth.sessionExpired}</FormNotice>}
        <FormError message={error} />
        <TextField
          label={t.auth.email}
          type="email"
          autoComplete="email"
          required
          autoFocus
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <div>
          <PasswordField
            label={t.auth.password}
            autoComplete="current-password"
            required
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          <Link to="/forgot-password" state={{ email }} className="mt-2 inline-block text-sm font-normal">
            {t.auth.forgotLink}
          </Link>
        </div>
        <SubmitButton busy={busy}>{t.auth.loginSubmit}</SubmitButton>
      </form>
    </AuthCard>
  );
}

function loginError(err: unknown, t: ReturnType<typeof useLanguage>["t"]) {
  if (err instanceof ApiError) {
    if (err.status === 401) return t.auth.errors.invalidCredentials;
    if (err.status === 429) return t.auth.errors.locked(Math.max(1, Math.ceil((err.retryAfter ?? 600) / 60)));
  }
  return t.auth.errors.generic;
}
