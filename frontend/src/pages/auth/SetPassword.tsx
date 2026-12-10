import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { ApiError } from "../../api/client";
import { useAuth } from "../../auth/context";
import { AuthCard, FormError, PASSWORD_MAX, PASSWORD_MIN, PasswordField, SubmitButton } from "../../components/AuthForm";
import { useLanguage } from "../../i18n/context";

// Read once into state on the first render: the effect below then removes it from the address bar
function tokenFromUrl() {
  return new URLSearchParams(window.location.search).get("token");
}

/**
 * /set-password?token=...: where reset and invite emails link to. Choosing a password logs the user in.
 * The token is taken out of the address bar right away so it doesn't stay in history or get shared by accident.
 */
export default function SetPassword() {
  const { t } = useLanguage();
  const { setPassword } = useAuth();
  const navigate = useNavigate();
  const [token] = useState(tokenFromUrl);
  const [password, setPasswordValue] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [linkInvalid, setLinkInvalid] = useState(false);

  useEffect(() => {
    if (window.location.search) window.history.replaceState(window.history.state, "", window.location.pathname);
  }, []);

  if (!token || linkInvalid) {
    return (
      <AuthCard title={t.auth.setTitle} footer={<Link to="/login">{t.auth.backToLogin}</Link>}>
        <FormError message={linkInvalid ? t.auth.errors.invalidLink : t.auth.setMissingToken} />
        <Link to="/forgot-password" className="btn mt-5 w-full">
          {t.auth.requestNewLink}
        </Link>
      </AuthCard>
    );
  }

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (password.length < PASSWORD_MIN) return setError(t.auth.errors.passwordTooShort);
    if (password.length > PASSWORD_MAX) return setError(t.auth.errors.passwordTooLong);
    if (password !== confirm) return setError(t.auth.errors.passwordsDiffer);
    setBusy(true);
    setError(null);
    try {
      await setPassword(token, password);
      navigate("/", { replace: true });
    } catch (err) {
      // Wrong, used and expired tokens all come back as 400
      if (err instanceof ApiError && err.status === 400) setLinkInvalid(true);
      else setError(t.auth.errors.generic);
      setBusy(false);
    }
  };

  return (
    <AuthCard title={t.auth.setTitle} intro={t.auth.setIntro}>
      <form onSubmit={onSubmit} className="space-y-5">
        <FormError message={error} />
        <PasswordField
          label={t.auth.newPassword}
          hint={t.auth.passwordHint}
          autoComplete="new-password"
          required
          autoFocus
          minLength={PASSWORD_MIN}
          maxLength={PASSWORD_MAX}
          value={password}
          onChange={(event) => setPasswordValue(event.target.value)}
        />
        <PasswordField
          label={t.auth.confirmPassword}
          autoComplete="new-password"
          required
          maxLength={PASSWORD_MAX}
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
        />
        <SubmitButton busy={busy}>{t.auth.setSubmit}</SubmitButton>
      </form>
    </AuthCard>
  );
}
