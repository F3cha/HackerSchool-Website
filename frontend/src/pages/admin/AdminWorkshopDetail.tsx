import { ArrowLeft, ChevronDown, Download, ExternalLink, Eye, Pencil, Send, Trash2, XCircle } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { apiPost, apiRequest } from "../../api/client";
import type { Activity, Participation, User } from "../../api/types";
import { useApi } from "../../api/useApi";
import { Badge, ConfirmDialog, DANGER_BUTTON, LoadError, SECONDARY_BUTTON } from "../../components/admin/AdminDialog";
import { FormError } from "../../components/AuthForm";
import { localeFor } from "../../components/EventCard";
import { useLanguage } from "../../i18n/context";
import { STATUS_TONE } from "./AdminWorkshops";
import ExportParticipantsDialog from "./ExportParticipantsDialog";
import WorkshopForm, { WorkshopPreview } from "./WorkshopForm";

/** /admin/workshops/:id: the workshop's actions, who registered (left) and a summary of the seats (right). */
export default function AdminWorkshopDetail() {
  const { id } = useParams();
  const { t, lang } = useLanguage();
  const activity = useApi<Activity>(`/api/activities/${id}`);
  const participations = useApi<Participation[]>(`/api/activities/${id}/participations`);
  // Registrations only store user ids; the user list gives their names
  const users = useApi<User[]>("/api/admin/users");
  const navigate = useNavigate();
  const [dialog, setDialog] = useState<"edit" | "cancel" | "delete" | "preview" | null>(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const date = new Intl.DateTimeFormat(localeFor(lang), { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  const reloadAll = () => {
    activity.reload();
    participations.reload();
  };

  // Runs one action; on success closes the dialog and refreshes (or leaves, after a delete)
  const run = async (action: () => Promise<unknown>, after: () => void = reloadAll) => {
    setBusy(true);
    setActionError(null);
    try {
      await action();
      setDialog(null);
      after();
    } catch {
      setActionError(t.admin.actionError);
    } finally {
      setBusy(false);
    }
  };
  const openDialog = (which: "edit" | "cancel" | "delete" | "preview") => {
    setActionError(null);
    setDialog(which);
  };

  const now = Date.now();
  const current = activity.data;
  const ended = current ? new Date(current.endingTime).getTime() < now : false;
  // Dates must be in the future (backend @Future), so past and cancelled ones can't be edited
  const editable = current ? current.status !== "CANCELLED" && new Date(current.applicationDeadline).getTime() > now : false;

  const live = participations.data?.filter((p) => p.status !== "CANCELLED") ?? [];
  const ready = live.filter((p) => p.status === "CONFIRMED").length;
  const pending = live.length - ready;

  return (
    <section aria-labelledby="admin-workshop">
      <Link to="/admin/workshops" className="mb-5 inline-flex items-center gap-2 text-sm">
        <ArrowLeft className="h-4 w-4" aria-hidden />
        {t.admin.workshops.backToList}
      </Link>

      {activity.error ? (
        <LoadError onRetry={activity.reload} />
      ) : !activity.data ? (
        <div className="h-64 animate-pulse rounded-xs bg-surface" />
      ) : (
        <>
          <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <h2 id="admin-workshop" className="text-2xl">
                {activity.data.name}
              </h2>
              <p className="mt-1 flex flex-wrap items-center gap-3 text-sm text-fg-muted">
                <span>{date.format(new Date(activity.data.startingTime))}</span>
                <Badge tone={STATUS_TONE[activity.data.status]}>{t.admin.workshops.statuses[activity.data.status]}</Badge>
              </p>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <button type="button" onClick={() => openDialog("preview")} className={SECONDARY_BUTTON}>
                <Eye className="h-3.5 w-3.5" aria-hidden />
                {t.admin.workshops.form.preview}
              </button>
              {activity.data.status === "PUBLISHED" && (
                <Link to={`/workshops/${activity.data.id}`} className={SECONDARY_BUTTON}>
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                  {t.admin.workshops.view}
                </Link>
              )}
              {editable && (
                <button type="button" onClick={() => openDialog("edit")} className={SECONDARY_BUTTON}>
                  <Pencil className="h-3.5 w-3.5" aria-hidden />
                  {t.admin.workshops.edit}
                </button>
              )}
              {activity.data.status === "DRAFT" && (
                <button type="button" onClick={() => run(() => apiPost(`/api/activities/${id}/publish`))} disabled={busy} className={SECONDARY_BUTTON}>
                  <Send className="h-3.5 w-3.5" aria-hidden />
                  {t.admin.workshops.publish}
                </button>
              )}
              {activity.data.status !== "CANCELLED" && !ended && (
                <button type="button" onClick={() => openDialog("cancel")} className={SECONDARY_BUTTON}>
                  <XCircle className="h-3.5 w-3.5" aria-hidden />
                  {t.admin.workshops.cancel}
                </button>
              )}
              {activity.data.status === "CANCELLED" && (
                <button type="button" onClick={() => openDialog("delete")} className={DANGER_BUTTON}>
                  <Trash2 className="h-3.5 w-3.5" aria-hidden />
                  {t.admin.workshops.delete}
                </button>
              )}
            </div>
          </div>

          {actionError && !dialog && (
            <div className="mb-4">
              <FormError message={actionError} />
            </div>
          )}

          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
            <div className="rounded-xs border border-line bg-surface p-5">
              <Registrations workshopName={activity.data.name} participations={participations} users={users.data ?? []} onChange={reloadAll} />
            </div>
            <aside className="rounded-xs border border-line bg-surface p-5" aria-label={t.admin.workshops.summary}>
              {participations.data ? (
                <SeatsDonut total={live.length} pending={pending} ready={ready} capacity={activity.data.capacity} />
              ) : (
                <div className="mx-auto h-48 w-48 animate-pulse rounded-full bg-surface-2" />
              )}
              {participations.data && users.data ? (
                <Revenue live={live} users={users.data} priceCents={activity.data.priceCents} />
              ) : (
                <div className="mt-5 h-24 animate-pulse rounded-xs bg-surface-2" />
              )}
            </aside>
          </div>

          {dialog === "preview" && (
            // A draft is shown as it will look once published
            <WorkshopPreview
              event={activity.data.status === "DRAFT" ? { ...activity.data, status: "PUBLISHED" } : activity.data}
              onClose={() => setDialog(null)}
            />
          )}

          {dialog === "edit" && (
            <WorkshopForm
              activity={activity.data}
              onClose={() => setDialog(null)}
              onSaved={() => {
                setDialog(null);
                reloadAll();
              }}
            />
          )}

          {dialog === "cancel" && (
            <ConfirmDialog
              title={t.admin.workshops.cancelTitle}
              text={t.admin.workshops.cancelText(activity.data.name)}
              confirmLabel={t.admin.workshops.cancelConfirm}
              cancelLabel={t.admin.workshops.keep}
              busy={busy}
              error={actionError}
              onConfirm={() => run(() => apiPost(`/api/activities/${id}/cancel`))}
              onClose={() => setDialog(null)}
            />
          )}

          {dialog === "delete" && (
            <ConfirmDialog
              title={t.admin.workshops.deleteTitle}
              text={t.admin.workshops.deleteText(activity.data.name)}
              confirmLabel={t.admin.workshops.deleteConfirm}
              cancelLabel={t.admin.workshops.keep}
              busy={busy}
              error={actionError}
              // Permanent; the backend only allows it for cancelled workshops. The page is gone, so go back to the list
              onConfirm={() => run(() => apiRequest("DELETE", `/api/activities/${id}`), () => navigate("/admin/workshops"))}
              onClose={() => setDialog(null)}
            />
          )}
        </>
      )}
    </section>
  );
}

/** Ring of the seats: ready (green) and awaiting payment (amber) out of the capacity, total in the middle. */
function SeatsDonut({ total, pending, ready, capacity }: { total: number; pending: number; ready: number; capacity: number }) {
  const { t } = useLanguage();
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  // Never more than a full ring, even if the capacity was lowered below the registrations
  const scale = Math.max(capacity, total, 1);
  const readyLength = (ready / scale) * circumference;
  const pendingLength = (pending / scale) * circumference;

  const legend = [
    { label: t.admin.workshops.stats.total, value: `${total}/${capacity}`, swatch: "bg-line-strong" },
    { label: t.admin.workshops.stats.pending, value: pending, swatch: "bg-amber-400" },
    { label: t.admin.workshops.stats.ready, value: ready, swatch: "bg-accent" },
  ];

  return (
    <div>
      <div className="relative mx-auto h-48 w-48">
        <svg viewBox="0 0 120 120" className="h-full w-full -rotate-90" aria-hidden>
          <circle cx="60" cy="60" r={radius} fill="none" strokeWidth="10" className="stroke-line-strong" />
          {ready > 0 && (
            <circle
              cx="60"
              cy="60"
              r={radius}
              fill="none"
              strokeWidth="10"
              className="stroke-accent transition-all"
              strokeDasharray={`${readyLength} ${circumference}`}
            />
          )}
          {pending > 0 && (
            <circle
              cx="60"
              cy="60"
              r={radius}
              fill="none"
              strokeWidth="10"
              className="stroke-amber-400 transition-all"
              strokeDasharray={`${pendingLength} ${circumference}`}
              strokeDashoffset={-readyLength}
            />
          )}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-4xl font-bold text-fg">{total}</span>
          <span className="text-xs uppercase tracking-[0.05em] text-fg-muted">{t.admin.workshops.stats.ofSeats(capacity)}</span>
        </div>
      </div>
      <dl className="mt-5 divide-y divide-line text-sm">
        {legend.map(({ label, value, swatch }) => (
          <div key={label} className="flex items-center justify-between gap-3 py-2">
            <dt className="flex items-center gap-2 text-fg-muted">
              <span className={`h-2.5 w-2.5 rounded-full ${swatch}`} aria-hidden />
              {label}
            </dt>
            <dd className="font-bold text-fg">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

// Order of each "status" sort; cancelled registrations always go last
const STATUS_ORDERS = {
  pending: { PENDING_PAYMENT: 0, CONFIRMED: 1, CANCELLED: 2 },
  confirmed: { CONFIRMED: 0, PENDING_PAYMENT: 1, CANCELLED: 2 },
} as const;

// The options of the sort dropdown
const SORTS = ["status-pending", "status-confirmed", "name-asc", "name-desc"] as const;
type Sort = (typeof SORTS)[number];

/**
 * Money from the workshop: only clients pay (members are confirmed for free, see ActivityService.register).
 * Expected counts every client still holding a seat; actual only those already marked as paid.
 * Uses the current price, since registrations don't store what was charged.
 */
function Revenue({ live, users, priceCents }: { live: Participation[]; users: User[]; priceCents: number }) {
  const { t, lang } = useLanguage();
  const r = t.admin.workshops.revenue;
  const clients = new Set(users.filter((user) => user.role === "CLIENT").map((user) => user.id));
  const paying = live.filter((participation) => clients.has(participation.userId));
  const expected = paying.length * priceCents;
  const actual = paying.filter((participation) => participation.status === "CONFIRMED").length * priceCents;
  const money = new Intl.NumberFormat(localeFor(lang), { style: "currency", currency: "EUR" });
  const share = expected > 0 ? Math.min(100, (actual / expected) * 100) : 0;

  return (
    <div className="mt-5 border-t border-line pt-5">
      <h3 className="text-xs font-bold uppercase tracking-[0.05em] text-fg-muted">{r.title}</h3>
      {priceCents === 0 ? (
        <p className="mt-2 text-sm text-fg-muted">{r.free}</p>
      ) : (
        <>
          <dl className="mt-3 grid grid-cols-2 gap-3">
            <div>
              <dt className="text-xs text-fg-muted">{r.expected}</dt>
              <dd className="font-heading text-2xl text-fg">{money.format(expected / 100)}</dd>
            </div>
            <div>
              <dt className="text-xs text-fg-muted">{r.actual}</dt>
              <dd className="font-heading text-2xl text-accent">{money.format(actual / 100)}</dd>
            </div>
          </dl>
          {/* How much of the expected money is already in */}
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-line-strong" aria-hidden>
            <div className="h-full rounded-full bg-accent transition-all" style={{ width: `${share}%` }} />
          </div>
          <p className="mt-2 text-xs text-fg-muted">{r.note(paying.length, money.format(priceCents / 100))}</p>
        </>
      )}
    </div>
  );
}

type ParticipationsState = { data: Participation[] | null; error: Error | null; reload: () => void };

/** Who registered for the workshop, with "mark as paid" for pending payments. */
function Registrations({
  workshopName,
  participations,
  users,
  onChange,
}: {
  workshopName: string;
  participations: ParticipationsState;
  users: User[];
  onChange: () => void;
}) {
  const { t, lang } = useLanguage();
  const { data, error, reload } = participations;
  const [busyId, setBusyId] = useState<number | null>(null);
  const [failed, setFailed] = useState(false);
  const [sort, setSort] = useState<Sort>("status-pending");
  const [exporting, setExporting] = useState(false);
  const byId = new Map(users.map((user) => [user.id, user]));
  const date = new Intl.DateTimeFormat(localeFor(lang), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

  const markPaid = async (participation: Participation) => {
    setBusyId(participation.id);
    setFailed(false);
    try {
      await apiPost(`/api/activities/participations/${participation.id}/confirm`);
    } catch {
      // It may have been released in the meantime (30-minute window); the reload shows the current state
      setFailed(true);
    } finally {
      setBusyId(null);
      onChange();
    }
  };

  if (error) return <LoadError onRetry={reload} />;
  if (!data) return <div className="h-12 animate-pulse rounded-xs bg-surface-2" />;

  const collator = new Intl.Collator(localeFor(lang), { sensitivity: "base" });
  // Deleted users have no name; they go last when sorting by name
  const nameOf = (participation: Participation) => byId.get(participation.userId)?.name ?? "\uffff";
  const byName = (a: Participation, b: Participation) => collator.compare(nameOf(a), nameOf(b));
  const statusOrder = STATUS_ORDERS[sort === "status-confirmed" ? "confirmed" : "pending"];
  const byStatus = (a: Participation, b: Participation) => statusOrder[a.status] - statusOrder[b.status];
  const primary =
    sort === "name-asc" ? byName : sort === "name-desc" ? (a: Participation, b: Participation) => byName(b, a) : byStatus;
  const secondary = sort.startsWith("name") ? byStatus : byName;
  const rows = [...data].sort((a, b) => primary(a, b) || secondary(a, b) || b.createdAt.localeCompare(a.createdAt));

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-xs font-bold uppercase tracking-[0.05em] text-fg-muted">{t.admin.workshops.registrations}</h3>
        <div className="flex flex-wrap items-center gap-3">
          {data.length > 1 && (
            <label className="flex items-center gap-2 text-xs text-fg-muted">
              {t.admin.workshops.sort.label}
              <span className="relative">
                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value as Sort)}
                  className="appearance-none rounded-xs border border-line-strong bg-page py-1.5 pl-3 pr-8 text-xs font-bold text-fg transition-colors hover:border-fg focus:border-accent focus:outline-none"
                >
                  {SORTS.map((option) => (
                    <option key={option} value={option}>
                      {t.admin.workshops.sort.options[option]}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2" aria-hidden />
              </span>
            </label>
          )}
          {data.length > 0 && (
            <button type="button" onClick={() => setExporting(true)} disabled={users.length === 0} className={SECONDARY_BUTTON}>
              <Download className="h-3.5 w-3.5" aria-hidden />
              {t.admin.workshops.export.button}
            </button>
          )}
        </div>
      </div>
      {exporting && <ExportParticipantsDialog workshopName={workshopName} participations={data} users={users} onClose={() => setExporting(false)} />}
      {failed && (
        <p role="alert" className="mb-3 text-sm text-red-300">
          {t.admin.actionError}
        </p>
      )}
      {rows.length === 0 ? (
        <p className="text-fg-muted">{t.admin.workshops.noParticipants}</p>
      ) : (
        <ul className="divide-y divide-line">
          {rows.map((participation) => {
            const user = byId.get(participation.userId);
            return (
              <li key={participation.id} className={`flex flex-wrap items-center gap-x-4 gap-y-2 py-2.5 ${participation.status === "CANCELLED" ? "opacity-60" : ""}`}>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-bold text-fg">
                    {user?.name ?? t.admin.workshops.deletedUser}
                    {user && <span className="ml-2 font-normal text-fg-muted">· {t.admin.roles[user.role]}</span>}
                  </p>
                  {user && <p className="truncate text-fg-muted">{user.email}</p>}
                </div>
                <span className="text-xs text-fg-muted">
                  {t.admin.workshops.registeredAt} {date.format(new Date(participation.createdAt))}
                </span>
                <Badge tone={participation.status === "CONFIRMED" ? "green" : participation.status === "PENDING_PAYMENT" ? "amber" : "grey"}>
                  {t.admin.workshops.participantStatuses[participation.status]}
                </Badge>
                {participation.status === "PENDING_PAYMENT" && (
                  <button type="button" onClick={() => markPaid(participation)} disabled={busyId === participation.id} className={SECONDARY_BUTTON}>
                    {t.admin.workshops.markPaid}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
