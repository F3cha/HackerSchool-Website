import { LogIn } from "lucide-react";
import { useState } from "react";
import { Link, useLocation } from "react-router";
import { ApiError, apiRequest } from "../api/client";
import type { Activity, Participation } from "../api/types";
import { useApi } from "../api/useApi";
import { useAuth } from "../auth/context";
import { useLanguage } from "../i18n/context";
import { FormError, FormSuccess } from "./AuthForm";
import { localeFor } from "./EventCard";

// How long the backend holds an unpaid seat (ActivityService.PAYMENT_WINDOW)
const PAYMENT_WINDOW_MS = 30 * 60 * 1000;

type Props = {
  event: Activity;
  /** Called after registering or cancelling, to reload the workshop (its free seats change) */
  onChange: () => void;
};

/**
 * The bottom of the workshop's details panel: "log in to register", "register",
 * or the user's registration with a way to cancel it.
 */
export default function WorkshopRegistration({ event, onChange }: Props) {
  const { user } = useAuth();
  const { t } = useLanguage();
  const location = useLocation();
  const open = isRegistrationOpen(event);

  if (!user) {
    if (!open) return null;
    return (
      <Link to="/login" state={{ from: location.pathname }} className="btn mt-6 w-full">
        <LogIn className="h-4 w-4" aria-hidden />
        {t.workshop.loginToRegister}
      </Link>
    );
  }
  // Keyed by user so logging in as someone else starts fresh
  return <UserRegistration key={user.id} event={event} open={open} onChange={onChange} />;
}

export function isRegistrationOpen(event: Activity) {
  return event.status === "PUBLISHED" && event.freeSeats > 0 && new Date(event.applicationDeadline).getTime() > Date.now();
}

function UserRegistration({ event, open, onChange }: Props & { open: boolean }) {
  const { t, lang } = useLanguage();
  const { data: mine, reload } = useApi<Participation[]>("/api/activities/participations/mine");
  const [busy, setBusy] = useState(false);
  // Each error shows only in its own state: a register 409 can mean "full" or "already registered",
  // and in the second case the reload below shows the registration instead of the error
  const [error, setError] = useState<{ action: "register" | "cancel"; message: string } | null>(null);
  const [confirming, setConfirming] = useState(false);

  const participation = mine?.find((p) => p.activityId === event.id && p.status !== "CANCELLED");
  const started = new Date(event.startingTime).getTime() <= Date.now();

  const run = async (action: "register" | "cancel", request: () => Promise<unknown>, errorFor: (err: unknown) => string) => {
    setBusy(true);
    setError(null);
    try {
      await request();
    } catch (err) {
      setError({ action, message: errorFor(err) });
    } finally {
      // Refresh both either way: a 409 may mean someone else took the seat, or this user was already in
      reload();
      onChange();
      setBusy(false);
      setConfirming(false);
    }
  };

  const register = () =>
    run(
      "register",
      () => apiRequest("POST", `/api/activities/${event.id}/participations`),
      (err) => {
        if (err instanceof ApiError && err.status === 409) return t.workshop.errors.full;
        if (err instanceof ApiError && err.status === 400) return t.workshop.errors.closed;
        return t.workshop.errors.generic;
      },
    );

  const cancel = () =>
    run(
      "cancel",
      () => apiRequest("DELETE", `/api/activities/${event.id}/participations/mine`),
      (err) => (err instanceof ApiError && err.status === 400 ? t.workshop.errors.started : t.workshop.errors.generic),
    );

  // Still loading the user's registrations: keep the space so the panel doesn't jump
  if (!mine) return <div className="mt-6 h-11 animate-pulse rounded-xs bg-surface-2" aria-busy="true" />;

  if (participation) {
    const heldUntil = new Date(new Date(participation.createdAt).getTime() + PAYMENT_WINDOW_MS);
    return (
      <div className="mt-6 space-y-4">
        {participation.status === "CONFIRMED" ? (
          <FormSuccess>{t.workshop.registered}</FormSuccess>
        ) : (
          <FormSuccess>
            {t.workshop.pending(new Intl.DateTimeFormat(localeFor(lang), { hour: "2-digit", minute: "2-digit" }).format(heldUntil))}
          </FormSuccess>
        )}
        <FormError message={error?.action === "cancel" ? error.message : null} />
        {!started &&
          (confirming ? (
            <div className="rounded-xs border border-line-strong p-4">
              <p className="text-sm text-fg">{t.workshop.confirmCancel}</p>
              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={cancel}
                  disabled={busy}
                  className="flex-1 rounded-xs border border-red-400/60 px-3 py-2 text-sm font-bold uppercase tracking-[0.02em] text-red-300 transition-colors hover:bg-red-400/10 disabled:opacity-60"
                >
                  {t.workshop.confirmCancelYes}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirming(false)}
                  disabled={busy}
                  className="flex-1 rounded-xs border border-line-strong px-3 py-2 text-sm font-bold uppercase tracking-[0.02em] text-fg transition-colors hover:border-fg"
                >
                  {t.workshop.confirmCancelNo}
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirming(true)}
              className="w-full text-center text-sm text-fg-muted underline-offset-4 transition-colors hover:text-fg hover:underline"
            >
              {t.workshop.cancelRegistration}
            </button>
          ))}
      </div>
    );
  }

  // Not registered: the button only while registration is open; the status badge explains the rest
  return (
    <div className="mt-6 space-y-4">
      <FormError message={error?.action === "register" ? error.message : null} />
      {open && (
        <button type="button" onClick={register} disabled={busy} aria-busy={busy} className="btn w-full disabled:cursor-wait disabled:opacity-70">
          {busy ? t.auth.working : t.workshop.register}
        </button>
      )}
    </div>
  );
}
