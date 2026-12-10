import { ChevronRight, ExternalLink, Pencil, Plus, Send, Trash2, XCircle } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { apiPost, apiRequest } from "../../api/client";
import type { Activity } from "../../api/types";
import { useApi } from "../../api/useApi";
import { Badge, ConfirmDialog, DANGER_BUTTON, LoadError, SECONDARY_BUTTON } from "../../components/admin/AdminDialog";
import { FormError } from "../../components/AuthForm";
import { localeFor } from "../../components/EventCard";
import { useLanguage } from "../../i18n/context";
import WorkshopForm from "./WorkshopForm";

export const STATUS_TONE = { DRAFT: "grey", PUBLISHED: "green", CANCELLED: "red" } as const;

/** /admin/workshops: every workshop (drafts included), with create, edit, publish and cancel; a name opens its registrations. */
export default function AdminWorkshops() {
  const { t, lang } = useLanguage();
  const { data: activities, error, loading, reload } = useApi<Activity[]>("/api/activities/all");
  const [editing, setEditing] = useState<Activity | "new" | null>(null);
  const [cancelling, setCancelling] = useState<Activity | null>(null);
  const [deleting, setDeleting] = useState<Activity | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const date = new Intl.DateTimeFormat(localeFor(lang), { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  const now = Date.now();

  const publish = async (activity: Activity) => {
    setBusyId(activity.id);
    setActionError(null);
    try {
      await apiPost(`/api/activities/${activity.id}/publish`);
      reload();
    } catch {
      setActionError(t.admin.actionError);
    } finally {
      setBusyId(null);
    }
  };

  const cancel = async () => {
    if (!cancelling) return;
    setBusyId(cancelling.id);
    setActionError(null);
    try {
      await apiPost(`/api/activities/${cancelling.id}/cancel`);
      setCancelling(null);
      reload();
    } catch {
      setActionError(t.admin.actionError);
    } finally {
      setBusyId(null);
    }
  };

  // Permanent; the backend only allows it for cancelled workshops
  const remove = async () => {
    if (!deleting) return;
    setBusyId(deleting.id);
    setActionError(null);
    try {
      await apiRequest("DELETE", `/api/activities/${deleting.id}`);
      setDeleting(null);
      reload();
    } catch {
      setActionError(t.admin.actionError);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section aria-labelledby="admin-workshops">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <h2 id="admin-workshops" className="text-2xl">
          {t.admin.nav.workshops}
        </h2>
        <button type="button" onClick={() => setEditing("new")} className="btn">
          <Plus className="h-4 w-4" aria-hidden />
          {t.admin.workshops.new}
        </button>
      </div>

      {actionError && !cancelling && !deleting && (
        <div className="mb-4">
          <FormError message={actionError} />
        </div>
      )}

      {error ? (
        <LoadError onRetry={reload} />
      ) : loading && !activities ? (
        <div className="h-64 animate-pulse rounded-xs bg-surface" />
      ) : activities && activities.length === 0 ? (
        <p className="rounded-xs border border-dashed border-line-strong p-10 text-center text-fg-muted">{t.admin.workshops.empty}</p>
      ) : (
        <div className="overflow-x-auto rounded-xs border border-line bg-surface">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-line text-xs uppercase tracking-[0.05em] text-fg-muted">
              <tr>
                <th className="px-4 py-3 font-bold">{t.admin.workshops.name}</th>
                <th className="px-4 py-3 font-bold">{t.admin.workshops.date}</th>
                <th className="px-4 py-3 font-bold">{t.admin.workshops.status}</th>
                <th className="px-4 py-3 font-bold">{t.admin.workshops.seats}</th>
                <th className="px-4 py-3 text-right font-bold">{t.admin.workshops.actions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {activities?.map((activity) => {
                const ended = new Date(activity.endingTime).getTime() < now;
                // Dates must be in the future (backend @Future), so past and cancelled ones can't be edited
                const editable = activity.status !== "CANCELLED" && new Date(activity.applicationDeadline).getTime() > now;
                return (
                  <tr key={activity.id} className={ended || activity.status === "CANCELLED" ? "text-fg-muted" : ""}>
                    <td className="px-4 py-3">
                      <Link to={`/admin/workshops/${activity.id}`} className="group flex items-center gap-2 font-bold text-fg hover:text-accent">
                        {activity.name}
                        <ChevronRight className="h-4 w-4 shrink-0 opacity-50 transition-transform group-hover:translate-x-0.5" aria-hidden />
                      </Link>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">{date.format(new Date(activity.startingTime))}</td>
                    <td className="px-4 py-3">
                      <Badge tone={STATUS_TONE[activity.status]}>{t.admin.workshops.statuses[activity.status]}</Badge>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      {activity.capacity - activity.freeSeats}/{activity.capacity}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        {activity.status === "PUBLISHED" && (
                          <Link to={`/workshops/${activity.id}`} className={SECONDARY_BUTTON} aria-label={`${t.admin.workshops.view}: ${activity.name}`}>
                            <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                          </Link>
                        )}
                        {editable && (
                          <button type="button" onClick={() => setEditing(activity)} className={SECONDARY_BUTTON}>
                            <Pencil className="h-3.5 w-3.5" aria-hidden />
                            {t.admin.workshops.edit}
                          </button>
                        )}
                        {activity.status === "DRAFT" && (
                          <button type="button" onClick={() => publish(activity)} disabled={busyId === activity.id} className={SECONDARY_BUTTON}>
                            <Send className="h-3.5 w-3.5" aria-hidden />
                            {t.admin.workshops.publish}
                          </button>
                        )}
                        {activity.status !== "CANCELLED" && !ended && (
                          <button
                            type="button"
                            onClick={() => {
                              setActionError(null);
                              setCancelling(activity);
                            }}
                            className={SECONDARY_BUTTON}
                          >
                            <XCircle className="h-3.5 w-3.5" aria-hidden />
                            {t.admin.workshops.cancel}
                          </button>
                        )}
                        {activity.status === "CANCELLED" && (
                          <button
                            type="button"
                            onClick={() => {
                              setActionError(null);
                              setDeleting(activity);
                            }}
                            className={DANGER_BUTTON}
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden />
                            {t.admin.workshops.delete}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <WorkshopForm
          activity={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            reload();
          }}
        />
      )}

      {cancelling && (
        <ConfirmDialog
          title={t.admin.workshops.cancelTitle}
          text={t.admin.workshops.cancelText(cancelling.name)}
          confirmLabel={t.admin.workshops.cancelConfirm}
          cancelLabel={t.admin.workshops.keep}
          busy={busyId === cancelling.id}
          error={actionError}
          onConfirm={cancel}
          onClose={() => setCancelling(null)}
        />
      )}

      {deleting && (
        <ConfirmDialog
          title={t.admin.workshops.deleteTitle}
          text={t.admin.workshops.deleteText(deleting.name)}
          confirmLabel={t.admin.workshops.deleteConfirm}
          cancelLabel={t.admin.workshops.keep}
          busy={busyId === deleting.id}
          error={actionError}
          onConfirm={remove}
          onClose={() => setDeleting(null)}
        />
      )}
    </section>
  );
}
