import { Download, Pencil, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { ApiError, apiGet, apiRequest } from "../api/client";
import type { User } from "../api/types";
import { useAuth } from "../auth/context";
import AdminDialog, { DANGER_BUTTON, SECONDARY_BUTTON } from "../components/admin/AdminDialog";
import { FormError, PasswordField, TextField } from "../components/AuthForm";
import { useLanguage } from "../i18n/context";
import { isValidPhone } from "../validation";

/** "Edit details" button and its dialog: name, phone and (members) bio. The email is the login, so it isn't here. */
export function EditDetails({ user }: { user: User }) {
  const { t } = useLanguage();
  const { updateUser } = useAuth();
  const e = t.profile.edit;
  const isMember = user.role !== "CLIENT";
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phoneNumber ?? "");
  const [bio, setBio] = useState(user.bio ?? "");
  // Field errors appear on the first submit, then follow what is typed
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const start = () => {
    setName(user.name);
    setPhone(user.phoneNumber ?? "");
    setBio(user.bio ?? "");
    setChecked(false);
    setError(null);
    setOpen(true);
  };

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setChecked(true);
    setError(null);
    if (!isValidPhone(phone)) return;
    setBusy(true);
    try {
      updateUser(await apiRequest<User>("PUT", "/api/users/me", { name: name.trim(), phoneNumber: phone.trim() || null, bio: isMember ? bio : null }));
      setOpen(false);
    } catch {
      setError(t.admin.actionError);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button type="button" onClick={start} className={`${SECONDARY_BUTTON} mt-5 w-full`}>
        <Pencil className="h-3.5 w-3.5" aria-hidden />
        {e.button}
      </button>
      {open && (
        <AdminDialog title={e.title} onClose={() => setOpen(false)}>
          <form onSubmit={onSubmit} className="space-y-4">
            <FormError message={error} />
            <TextField label={t.auth.name} required maxLength={255} autoComplete="name" autoFocus value={name} onChange={(ev) => setName(ev.target.value)} />
            <TextField
              label={t.profile.phone}
              type="tel"
              maxLength={20}
              autoComplete="tel"
              error={checked && !isValidPhone(phone) ? t.auth.errors.phoneInvalid : null}
              value={phone}
              onChange={(ev) => setPhone(ev.target.value)}
            />
            {isMember && (
              <div>
                <label htmlFor="profile-bio" className="mb-1.5 block text-xs font-bold uppercase tracking-[0.05em] text-fg-muted">
                  {t.profile.bio}
                </label>
                <textarea
                  id="profile-bio"
                  rows={4}
                  maxLength={2000}
                  value={bio}
                  onChange={(ev) => setBio(ev.target.value)}
                  className="w-full rounded-xs border border-line-strong bg-page px-3.5 py-2.5 text-fg transition-colors focus:border-accent focus:outline-none focus-visible:outline-none"
                />
                <p className="mt-1.5 text-xs text-fg-muted">{e.bioPublic}</p>
              </div>
            )}
            <p className="text-xs text-fg-muted">{e.emailNote}</p>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setOpen(false)} className={SECONDARY_BUTTON}>
                {t.admin.back}
              </button>
              <button type="submit" disabled={busy} className="btn disabled:opacity-70">
                {busy ? t.admin.saving : e.save}
              </button>
            </div>
          </form>
        </AdminDialog>
      )}
    </>
  );
}

/** GDPR rights in one place: a copy of everything stored about the user, and deleting the account. */
export function YourData() {
  const { t } = useLanguage();
  const { logout } = useAuth();
  const navigate = useNavigate();
  const d = t.profile.data;
  const [downloading, setDownloading] = useState(false);
  const [downloadFailed, setDownloadFailed] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const download = async () => {
    setDownloading(true);
    setDownloadFailed(false);
    try {
      const data = await apiGet<unknown>("/api/users/me/export");
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `hackerschool-my-data-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      setDownloadFailed(true);
    } finally {
      setDownloading(false);
    }
  };

  const deleteAccount = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await apiRequest("DELETE", "/api/users/me", { password });
      logout();
      navigate("/", { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.status === 400) setError(d.wrongPassword);
      else if (err instanceof ApiError && err.status === 409) setError(d.lastAdmin);
      else setError(t.admin.actionError);
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="profile-data" className="rounded-xs border border-line bg-surface p-6">
      <h2 id="profile-data" className="text-xl">
        {d.title}
      </h2>
      <p className="mt-2 text-sm text-fg-muted">
        {d.intro} <Link to="/privacy">{t.privacy.title}</Link>.
      </p>

      <div className="mt-5 divide-y divide-line border-t border-line">
        <div className="flex flex-wrap items-center justify-between gap-3 py-4">
          <div className="min-w-0 max-w-prose">
            <p className="font-bold text-fg">{d.downloadTitle}</p>
            <p className="text-sm text-fg-muted">{d.downloadText}</p>
            {downloadFailed && (
              <p role="alert" className="mt-1 text-sm text-red-300">
                {t.admin.actionError}
              </p>
            )}
          </div>
          <button type="button" onClick={download} disabled={downloading} className={SECONDARY_BUTTON}>
            <Download className="h-3.5 w-3.5" aria-hidden />
            {downloading ? t.auth.working : d.download}
          </button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 py-4">
          <div className="min-w-0 max-w-prose">
            <p className="font-bold text-fg">{d.deleteTitle}</p>
            <p className="text-sm text-fg-muted">{d.deleteText}</p>
          </div>
          <button
            type="button"
            onClick={() => {
              setPassword("");
              setError(null);
              setDeleting(true);
            }}
            className={DANGER_BUTTON}
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden />
            {d.delete}
          </button>
        </div>
      </div>

      {deleting && (
        <AdminDialog title={d.confirmTitle} onClose={() => setDeleting(false)}>
          <form onSubmit={deleteAccount} className="space-y-4">
            <p className="text-sm text-fg-muted">{d.confirmText}</p>
            <FormError message={error} />
            <PasswordField label={d.password} autoComplete="current-password" required autoFocus value={password} onChange={(ev) => setPassword(ev.target.value)} />
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setDeleting(false)} className={SECONDARY_BUTTON}>
                {d.keep}
              </button>
              <button type="submit" disabled={busy || password === ""} className={DANGER_BUTTON}>
                {busy ? t.auth.working : d.confirm}
              </button>
            </div>
          </form>
        </AdminDialog>
      )}
    </section>
  );
}
