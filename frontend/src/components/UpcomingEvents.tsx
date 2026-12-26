import { ArrowRight, CalendarX, RotateCw } from "lucide-react";
import { Link } from "react-router";
import type { Activity } from "../api/types";
import { useApi } from "../api/useApi";
import EventCard from "./EventCard";
import { useLanguage } from "../i18n/context";

const MAX_EVENTS = 3;

/** Next published workshops/events from the backend, as date cards. */
export default function UpcomingEvents() {
  const { t } = useLanguage();
  const { data, error, loading, reload } = useApi<Activity[]>("/api/activities");

  // The API also returns past published activities; keep the ones that haven't ended
  const now = Date.now();
  const upcoming = data?.filter((event) => new Date(event.endingTime).getTime() > now).slice(0, MAX_EVENTS);

  return (
    <section className="rounded-xs border border-line bg-surface p-7 sm:p-10" aria-labelledby="upcoming-events">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <h2 id="upcoming-events" className="text-3xl sm:text-4xl">
          {t.events.title}
        </h2>
        <Link to="/workshops" className="flex items-center gap-1.5 text-sm uppercase tracking-[0.05em]">
          {t.events.viewAll}
          <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </div>

      {loading && !data && (
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-3" aria-busy="true" aria-label={t.events.loading}>
          {Array.from({ length: MAX_EVENTS }, (_, i) => (
            <li key={i} className="h-32 animate-pulse rounded-xs bg-surface-2" />
          ))}
        </ul>
      )}

      {error && (
        <div role="alert" className="flex flex-wrap items-center gap-4">
          <p className="text-fg-muted">{t.events.error}</p>
          <button type="button" onClick={reload} className="btn">
            <RotateCw className="h-4 w-4" aria-hidden />
            {t.common.retry}
          </button>
        </div>
      )}

      {upcoming && upcoming.length === 0 && (
        <div className="flex flex-col items-center gap-3 rounded-xs border border-dashed border-line-strong px-6 py-10 text-center">
          <CalendarX className="h-9 w-9 text-fg-muted" aria-hidden />
          <p className="text-fg-muted">{t.events.empty}</p>
        </div>
      )}

      {upcoming && upcoming.length > 0 && (
        <ul className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {upcoming.map((event) => (
            <li key={event.id}>
              <EventCard event={event} compact />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
