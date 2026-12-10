import { useState, type FormEvent } from "react";
import { Link, useLocation } from "react-router";
import { ApiError, apiPost } from "../../api/client";
import { AuthCard, FormError, FormSuccess, SubmitButton, TextField } from "../../components/AuthForm";
import { useLanguage } from "../../i18n/context";

/** Asks for a reset link. The backend answers the same whether or not the email has an account. */
export default function ForgotPassword() {
  const { t } = useLanguage();
  const location = useLocation();
  // The login page passes along what was already typed there
  const [email, setEmail] = useState((location.state as { email?: string } | null)?.email ?? "");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await apiPost<void>("/api/auth/forgot-password", { email: email.trim() });
      setSent(true);
    } catch (err) {
      setError(err instanceof ApiError && err.status === 429 ? t.auth.errors.tooManyResets : t.auth.errors.generic);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthCard title={t.auth.forgotTitle} intro={sent ? undefined : t.auth.forgotIntro} footer={<Link to="/login">{t.auth.backToLogin}</Link>}>
      {sent ? (
        <FormSuccess>{t.auth.forgotSent}</FormSuccess>
      ) : (
        <form onSubmit={onSubmit} className="space-y-5">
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
          <SubmitButton busy={busy}>{t.auth.forgotSubmit}</SubmitButton>
        </form>
      )}
    </AuthCard>
  );
}
