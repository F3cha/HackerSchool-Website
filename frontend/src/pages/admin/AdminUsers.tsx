import { Check, Plus, Search, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { ApiError, apiPost, apiRequest } from "../../api/client";
import type { Role, User } from "../../api/types";
import { useApi } from "../../api/useApi";
import { useAuth } from "../../auth/context";
import AdminDialog, { Badge, ConfirmDialog, LoadError, SECONDARY_BUTTON } from "../../components/admin/AdminDialog";
import { FormError, TextField } from "../../components/AuthForm";
import { useLanguage } from "../../i18n/context";
import { isValidIstId, isValidPhone } from "../../validation";

const FILTERS: (Role | "ALL")[] = ["ALL", "ADMIN", "MEMBER", "EXTERNALMEMBER", "CLIENT"];
const MEMBER_ROLES = ["MEMBER", "EXTERNALMEMBER", "ADMIN"] as const;
const ROLE_TONE = { ADMIN: "green", MEMBER: "green", EXTERNALMEMBER: "amber", CLIENT: "grey" } as const;

/** /admin/users: everyone with an account. Add members (they get an invite email), set job titles, delete accounts. */
export default function AdminUsers() {
  const { t } = useLanguage();
  const { user: me } = useAuth();
  const { data: users, error, loading, reload } = useApi<User[]>("/api/admin/users");
  const [filter, setFilter] = useState<Role | "ALL">("ALL");
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState<User | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const needle = query.trim().toLowerCase();
  const shown = (users ?? []).filter(
    (user) =>
      (filter === "ALL" || user.role === filter) &&
      (!needle || user.name.toLowerCase().includes(needle) || user.email.toLowerCase().includes(needle)),
  );

  const remove = async () => {
    if (!deleting) return;
    setDeleteBusy(true);
    setDeleteError(null);
    try {
      await apiRequest("DELETE", `/api/admin/users/${deleting.id}`);
      setDeleting(null);
      reload();
    } catch {
      setDeleteError(t.admin.actionError);
    } finally {
      setDeleteBusy(false);
    }
  };

  return (
    <section aria-labelledby="admin-users">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <h2 id="admin-users" className="text-2xl">
          {t.admin.nav.users}
        </h2>
        <button type="button" onClick={() => setAdding(true)} className="btn">
          <Plus className="h-4 w-4" aria-hidden />
          {t.admin.users.add}
        </button>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative min-w-60 flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-fg-muted" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t.admin.users.search}
            aria-label={t.admin.users.search}
            className="w-full rounded-xs border border-line-strong bg-page py-2 pl-9 pr-3 text-sm text-fg placeholder:text-fg-muted/70 focus:border-accent focus:outline-none focus-visible:outline-none"
          />
        </div>
        <div role="group" aria-label={t.admin.users.role} className="flex flex-wrap gap-1">
          {FILTERS.map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setFilter(option)}
              aria-pressed={filter === option}
              className={`rounded-xs border px-3 py-1.5 text-xs font-bold uppercase tracking-[0.04em] transition-colors ${
                filter === option ? "border-accent bg-accent/10 text-accent" : "border-line-strong text-fg-muted hover:text-fg"
              }`}
            >
              {option === "ALL" ? t.admin.users.all : t.admin.roles[option]}
            </button>
          ))}
        </div>
        {users && <span className="text-sm text-fg-muted sm:ml-auto">{t.admin.users.count(shown.length)}</span>}
      </div>

      {error ? (
        <LoadError onRetry={reload} />
      ) : loading && !users ? (
        <div className="h-64 animate-pulse rounded-xs bg-surface" />
      ) : shown.length === 0 ? (
        <p className="rounded-xs border border-dashed border-line-strong p-10 text-center text-fg-muted">{t.admin.users.empty}</p>
      ) : (
        <div className="overflow-x-auto rounded-xs border border-line bg-surface">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead className="border-b border-line text-xs uppercase tracking-[0.05em] text-fg-muted">
              <tr>
                <th className="px-4 py-3 font-bold">{t.admin.users.name}</th>
                <th className="px-4 py-3 font-bold">{t.admin.users.email}</th>
                <th className="px-4 py-3 font-bold">{t.admin.users.role}</th>
                <th className="px-4 py-3 font-bold">{t.admin.users.jobTitle}</th>
                <th className="px-4 py-3">
                  <span className="sr-only">{t.admin.users.delete}</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {shown.map((user) => (
                <tr key={user.id}>
                  <td className="px-4 py-3 font-bold text-fg">
                    {user.name}
                    {user.id === me?.id && <span className="ml-1.5 font-normal text-fg-muted">({t.admin.users.you})</span>}
                  </td>
                  <td className="max-w-56 truncate px-4 py-3 text-fg-muted" title={user.email}>
                    {user.email}
                  </td>
                  <td className="px-4 py-3">
                    <Badge tone={ROLE_TONE[user.role]}>{t.admin.roles[user.role]}</Badge>
                  </td>
                  <td className="px-4 py-3">
                    {/* Clients have no profile, so no job title */}
                    {user.role !== "CLIENT" && <JobTitleEditor user={user} onSaved={reload} />}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {user.id !== me?.id && (
                      <button
                        type="button"
                        onClick={() => {
                          setDeleteError(null);
                          setDeleting(user);
                        }}
                        aria-label={`${t.admin.users.delete}: ${user.name}`}
                        className="rounded-xs p-2 text-fg-muted transition-colors hover:bg-red-400/10 hover:text-red-300"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden />
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {adding && (
        <AddMemberForm
          onClose={() => setAdding(false)}
          onSaved={() => {
            setAdding(false);
            reload();
          }}
        />
      )}

      {deleting && (
        <ConfirmDialog
          title={t.admin.users.deleteTitle}
          text={t.admin.users.deleteText(deleting.name)}
          confirmLabel={t.admin.users.deleteConfirm}
          cancelLabel={t.admin.users.keep}
          busy={deleteBusy}
          error={deleteError}
          onConfirm={remove}
          onClose={() => setDeleting(null)}
        />
      )}
    </section>
  );
}

/** Inline job title field; the save button shows up once it's changed. */
function JobTitleEditor({ user, onSaved }: { user: User; onSaved: () => void }) {
  const { t } = useLanguage();
  const [value, setValue] = useState(user.jobTitle ?? "");
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const changed = value.trim() !== (user.jobTitle ?? "");

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setState("saving");
    try {
      // PUT replaces the whole profile, so the current bio goes along unchanged
      await apiRequest("PUT", `/api/admin/users/${user.id}/profile`, { bio: user.bio, jobTitle: value.trim() || null });
      setState("saved");
      onSaved();
    } catch {
      setState("error");
    }
  };

  return (
    <form onSubmit={save} className="flex items-center gap-2">
      <input
        value={value}
        onChange={(event) => {
          setValue(event.target.value);
          setState("idle");
        }}
        maxLength={100}
        placeholder={t.admin.users.jobTitlePlaceholder}
        aria-label={`${t.admin.users.jobTitle}: ${user.name}`}
        aria-invalid={state === "error"}
        // The placeholder only shows on hover/focus, so empty rows don't look like they all say "President"
        className="w-44 rounded-xs border border-transparent bg-transparent px-2 py-1 text-fg placeholder:text-transparent hover:placeholder:text-fg-muted/50 focus:placeholder:text-fg-muted/50 transition-colors hover:border-line-strong focus:border-accent focus:bg-page focus:outline-none focus-visible:outline-none aria-[invalid=true]:border-red-400"
      />
      {changed && state !== "saved" && (
        <button type="submit" disabled={state === "saving"} aria-label={t.admin.users.saveJobTitle} className="rounded-xs bg-button p-1.5 text-black transition-colors hover:bg-button-hover disabled:opacity-60">
          <Check className="h-3.5 w-3.5" aria-hidden />
        </button>
      )}
      {state === "saved" && !changed && (
        <span role="status" className="text-xs text-accent">
          {t.admin.users.saved}
        </span>
      )}
    </form>
  );
}

function AddMemberForm({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const { t } = useLanguage();
  const u = t.admin.users;
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [istId, setIstId] = useState("");
  // Field errors appear on the first submit, then follow what is typed
  const [checked, setChecked] = useState(false);
  const [role, setRole] = useState<(typeof MEMBER_ROLES)[number]>("MEMBER");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setChecked(true);
    setError(null);
    if (!isValidPhone(phoneNumber) || !isValidIstId(istId)) return;
    setBusy(true);
    try {
      await apiPost(`/api/admin/users/members?role=${role}`, {
        name: name.trim(),
        email: email.trim(),
        phoneNumber: phoneNumber.trim() || null,
        istId: istId.trim() || null,
        bio: null,
      });
      onSaved();
    } catch (err) {
      setError(err instanceof ApiError && err.status === 409 ? u.emailTaken : t.admin.actionError);
      setBusy(false);
    }
  };

  return (
    <AdminDialog title={u.addTitle} onClose={onClose}>
      <form onSubmit={onSubmit} className="space-y-4">
        <p className="text-sm text-fg-muted">{u.addHint}</p>
        <FormError message={error} />
        <TextField label={u.name} required maxLength={255} autoFocus value={name} onChange={(e) => setName(e.target.value)} />
        <TextField label={u.email} type="email" required maxLength={255} value={email} onChange={(e) => setEmail(e.target.value)} />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            label={u.istId}
            optionalLabel={u.optional}
            maxLength={32}
            placeholder="ist1xxxxx"
            error={checked && !isValidIstId(istId) ? u.istIdInvalid : null}
            value={istId}
            onChange={(e) => setIstId(e.target.value)}
          />
          <TextField
            label={u.phone}
            optionalLabel={u.optional}
            type="tel"
            maxLength={20}
            error={checked && !isValidPhone(phoneNumber) ? t.auth.errors.phoneInvalid : null}
            value={phoneNumber}
            onChange={(e) => setPhoneNumber(e.target.value)}
          />
        </div>
        <fieldset>
          <legend className="mb-1.5 block text-xs font-bold uppercase tracking-[0.05em] text-fg-muted">{u.role}</legend>
          <div className="flex flex-wrap gap-2">
            {MEMBER_ROLES.map((option) => (
              <label
                key={option}
                className={`cursor-pointer rounded-xs border px-3 py-2 text-sm transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-fg ${
                  role === option ? "border-accent bg-accent/10 text-accent" : "border-line-strong text-fg-muted hover:text-fg"
                }`}
              >
                <input type="radio" name="role" value={option} checked={role === option} onChange={() => setRole(option)} className="sr-only" />
                {t.admin.roles[option]}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className={SECONDARY_BUTTON}>
            {t.admin.back}
          </button>
          <button type="submit" disabled={busy} className="btn disabled:opacity-70">
            {busy ? t.admin.saving : u.sendInvite}
          </button>
        </div>
      </form>
    </AdminDialog>
  );
}
