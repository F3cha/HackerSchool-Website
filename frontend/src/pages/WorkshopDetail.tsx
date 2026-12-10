import { ArrowLeft, CalendarDays, CalendarX, Clock, Hourglass, MapPin, RotateCw, Ticket, Users } from "lucide-react";
import type { ReactNode } from "react";
import { Link, useParams } from "react-router";
import { ApiError } from "../api/client";
import type { Activity } from "../api/types";
import { useApi } from "../api/useApi";
import { useAuth } from "../auth/context";
import { dayKey, formatPrice, localeFor } from "../components/EventCard";
import WorkshopRegistration from "../components/WorkshopRegistration";
import { useLanguage } from "../i18n/context";

/** /workshops/:id: one workshop with its full description and details. */
export default function WorkshopDetail() {
  const { id } = useParams();
  const { t } = useLanguage();
  const { data: event, error, loading, reload } = useApi<Activity>(`/api/activities/${id}`);

  return (
    <main className="mx-auto max-w-[1200px] px-5 py-10">
      <Link to="/workshops" className="mb-8 inline-flex items-center gap-1.5 text-sm uppercase tracking-[0.05em]">
        <ArrowLeft className="h-4 w-4" aria-hidden />
        {t.workshop.back}
      </Link>

      {loading && !event && (
        <div aria-busy="true" aria-label={t.workshop.loading}>
          <div className="aspect-[21/9] max-h-[50svh] w-full animate-pulse rounded-xs bg-surface" />
          <div className="mt-8 h-10 w-2/3 animate-pulse rounded-xs bg-surface" />
        </div>
      )}

      {error &&
        (error instanceof ApiError && error.status === 404 ? (
          <div className="flex flex-col items-center gap-3 rounded-xs border border-dashed border-line-strong px-6 py-16 text-center">
            <CalendarX className="h-10 w-10 text-fg-muted" aria-hidden />
            <h1 className="text-3xl">{t.workshop.notFound}</h1>
            <p className="text-fg-muted">{t.workshop.notFoundText}</p>
          </div>
        ) : (
          <div role="alert" className="flex flex-wrap items-center gap-4 rounded-xs border border-line bg-surface p-6">
            <p className="text-fg-muted">{t.workshop.error}</p>
            <button type="button" onClick={reload} className="btn">
              <RotateCw className="h-4 w-4" aria-hidden />
              {t.common.retry}
            </button>
          </div>
        ))}

      {event && <WorkshopContent event={event} onChange={reload} />}
    </main>
  );
}

/**
 * The workshop page itself. With `preview` (admin form) it shows a disabled Register button
 * instead of the real registration, so nothing is sent.
 */
export function WorkshopContent({ event, onChange, preview = false }: { event: Activity; onChange: () => void; preview?: boolean }) {
  const { t, lang } = useLanguage();
  const { user } = useAuth();
  const isMember = !!user && user.role !== "CLIENT";
  const locale = localeFor(lang);
  const start = new Date(event.startingTime);
  const end = new Date(event.endingTime);
  const deadline = new Date(event.applicationDeadline);
  const now = Date.now();

  const longDate = new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const time = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" });
  const sameDay = dayKey(start) === dayKey(end);
  const dateText = sameDay ? longDate.format(start) : `${longDate.format(start)} – ${longDate.format(end)}`;

  const cancelled = event.status === "CANCELLED";
  const ended = end.getTime() < now;
  const full = event.freeSeats <= 0;
  const open = !cancelled && !full && deadline.getTime() > now;
  const status = cancelled ? t.workshop.cancelled : full ? t.workshop.full : open ? t.workshop.open : t.workshop.closed;

  return (
    <article>
      {event.photoUrl && (
        <img
          src={event.photoUrl}
          alt=""
          className="aspect-[21/9] max-h-[50svh] w-full rounded-xs border border-line object-cover"
        />
      )}

      <header className="mt-8 flex flex-wrap items-center gap-4">
        <h1 className="text-4xl sm:text-5xl first-letter:uppercase">{event.name}</h1>
        <span
          className={`rounded-xs border px-2.5 py-1 text-xs font-bold uppercase tracking-[0.05em] ${
            open ? "border-accent/60 text-accent" : "border-line-strong text-fg-muted"
          }`}
        >
          {status}
        </span>
      </header>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_340px]">
        <section aria-labelledby="workshop-about">
          <h2 id="workshop-about" className="text-2xl">
            {t.workshop.about}
          </h2>
          {ended && !cancelled && <p className="mt-3 text-sm text-fg-muted italic">{t.workshop.ended}</p>}
          {/* pre-line keeps the line breaks an admin typed in the description */}
          <p className="mt-4 max-w-prose whitespace-pre-line text-fg-muted">{event.description || t.workshop.noDescription}</p>
        </section>

        <aside aria-labelledby="workshop-details" className="h-fit rounded-xs border border-line bg-surface p-6 lg:sticky lg:top-24">
          <h2 id="workshop-details" className="text-xl">
            {t.workshop.details}
          </h2>
          <dl className="mt-4 space-y-4">
            <Detail icon={<CalendarDays />} label={t.workshop.date}>
              <span className="first-letter:uppercase">{dateText}</span>
            </Detail>
            <Detail icon={<Clock />} label={t.workshop.time}>
              {time.format(start)}–{time.format(end)}
            </Detail>
            {event.location && (
              <Detail icon={<MapPin />} label={t.workshop.location}>
                {event.location}
              </Detail>
            )}
            <Detail icon={<Ticket />} label={t.workshop.price}>
              <span className="font-bold text-accent">{formatPrice(event.priceCents, locale, t.events.free)}</span>
              {/* Members always get in for free (the backend confirms them without payment) */}
              {isMember && event.priceCents > 0 && <span className="block text-sm text-fg-muted">{t.workshop.freeForMembers}</span>}
            </Detail>
            <Detail icon={<Users />} label={t.workshop.seats}>
              {full ? t.workshop.full : t.workshop.seatsOf(event.freeSeats, event.capacity)}
            </Detail>
            <Detail icon={<Hourglass />} label={t.workshop.deadline}>
              {new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" }).format(deadline)}
            </Detail>
          </dl>
          {!cancelled &&
            !ended &&
            (preview ? (
              <button type="button" disabled className="btn mt-6 w-full cursor-not-allowed">
                {t.workshop.register}
              </button>
            ) : (
              <WorkshopRegistration event={event} onChange={onChange} />
            ))}
        </aside>
      </div>
    </article>
  );
}

function Detail({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="flex gap-3">
      <span className="mt-0.5 text-accent [&>svg]:h-4 [&>svg]:w-4" aria-hidden>
        {icon}
      </span>
      <div className="min-w-0">
        <dt className="text-xs font-bold uppercase tracking-[0.05em] text-fg-muted">{label}</dt>
        <dd className="mt-0.5 text-fg">{children}</dd>
      </div>
    </div>
  );
}
