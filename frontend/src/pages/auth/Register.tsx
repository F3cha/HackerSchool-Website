import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router";
import { ApiError } from "../../api/client";
import { useAuth } from "../../auth/context";
import { AuthCard, FormError, PASSWORD_MAX, PASSWORD_MIN, PasswordField, SubmitButton, TextField } from "../../components/AuthForm";
import { useLanguage } from "../../i18n/context";
import { isValidPhone } from "../../validation";
import { useReturnTo } from "./Login";

/** Public sign-up. Always creates a client account; members are created by an admin. */
export default function Register() {
  const { t } = useLanguage();
  const { user, register } = useAuth();
  const navigate = useNavigate();
  const returnTo = useReturnTo();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [password, setPassword] = useState("");
  // Field errors appear on the first submit, then follow what is typed
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (user && !busy) return <Navigate to={returnTo} replace />;

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setChecked(true);
    setError(null);
    if (!isValidPhone(phoneNumber)) return;
    if (password.length < PASSWORD_MIN) return setError(t.auth.errors.passwordTooShort);
    setBusy(true);
    try {
      await register({ name: name.trim(), email: email.trim(), password, phoneNumber: phoneNumber.trim() || null });
      navigate(returnTo, { replace: true });
    } catch (err) {
      setError(err instanceof ApiError && err.status === 409 ? t.auth.errors.emailTaken : t.auth.errors.generic);
      setBusy(false);
    }
  };

  return (
    <AuthCard
      title={t.auth.registerTitle}
      intro={t.auth.registerIntro}
      footer={
        <>
          {t.auth.haveAccount}{" "}
          <Link to="/login" state={{ from: returnTo }}>
            {t.auth.loginTitle}
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-5">
        <FormError message={error} />
        <TextField
          label={t.auth.name}
          autoComplete="name"
          required
          autoFocus
          maxLength={255}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <TextField
          label={t.auth.email}
          type="email"
          autoComplete="email"
          required
          maxLength={255}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <TextField
          label={t.auth.phone}
          optionalLabel={t.auth.optional}
          type="tel"
          autoComplete="tel"
          maxLength={20}
          error={checked && !isValidPhone(phoneNumber) ? t.auth.errors.phoneInvalid : null}
          value={phoneNumber}
          onChange={(event) => setPhoneNumber(event.target.value)}
        />
        <PasswordField
          label={t.auth.password}
          hint={t.auth.passwordHint}
          autoComplete="new-password"
          required
          minLength={PASSWORD_MIN}
          maxLength={PASSWORD_MAX}
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <SubmitButton busy={busy}>{t.auth.registerSubmit}</SubmitButton>
        <p className="text-center text-xs text-fg-muted">
          {t.auth.privacyNote} <Link to="/privacy">{t.privacy.title}</Link>.
        </p>
      </form>
    </AuthCard>
  );
}
