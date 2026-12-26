import { CalendarX, RotateCw, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Activity } from "../api/types";
import { useApi } from "../api/useApi";
import EventCard, { dayKey, localeFor } from "../components/EventCard";
import WorkshopCalendar from "../components/WorkshopCalendar";
import { useLanguage } from "../i18n/context";

const LIST = "grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3";

export default function Workshops() {
  const { t, lang } = useLanguage();
  const { data: events, error, loading, reload } = useApi<Activity[]>("/api/activities");
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const listRef = useRef<HTMLElement>(null);

  // The list sits below the calendar, often off screen: bring it into view once it shows the picked day.
  // Clearing the day doesn't scroll.
  useEffect(() => {
    if (!selectedDay) return;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    listRef.current?.scrollIntoView({ behavior: reducedMotion ? "auto" : "smooth", block: "start" });
  }, [selectedDay]);

  // No day picked: everything that hasn't ended yet. Day picked: whatever touches that day, past or not.
  const now = Date.now();
  const shown = events?.filter((event) =>
    selectedDay
      ? dayKey(new Date(event.startingTime)) <= selectedDay && selectedDay <= dayKey(new Date(event.endingTime))
      : new Date(event.endingTime).getTime() > now,
  );

  const listTitle = selectedDay
    ? t.workshops.onDay(
        new Intl.DateTimeFormat(localeFor(lang), { weekday: "long", day: "numeric", month: "long" }).format(new Date(`${selectedDay}T00:00`)),
      )
    : t.workshops.upcoming;

  return (
    <main className="mx-auto max-w-[1200px] px-5 pb-14 pt-8 lg:pt-0">
      {/* Desktop: title and calendar fill the screen under the navbar (6rem and its border); the list starts below.
          A minimum, so a day with many workshops can still make it taller. Capped for very tall screens. */}
      <div className="lg:flex lg:min-h-[min(calc(100svh-6rem-1px),64rem)] lg:flex-col lg:py-6">
        <header className="mb-6 max-w-2xl lg:flex lg:max-w-none lg:items-baseline lg:gap-6">
          <h1 className="text-4xl sm:text-5xl">{t.nav.workshops}</h1>
          <p className="mt-3 text-lg text-fg-muted lg:mt-0 lg:text-base">{t.workshops.intro}</p>
        </header>

        {error ? (
          <div role="alert" className="flex flex-wrap items-center gap-4 rounded-xs border border-line bg-surface p-6">
            <p className="text-fg-muted">{t.events.error}</p>
            <button type="button" onClick={reload} className="btn">
              <RotateCw className="h-4 w-4" aria-hidden />
              {t.common.retry}
            </button>
          </div>
        ) : (
          <WorkshopCalendar events={events ?? []} selectedDay={selectedDay} onSelectDay={setSelectedDay} />
        )}
      </div>

      <section ref={listRef} className="mt-10 scroll-mt-32 lg:mt-4" aria-labelledby="workshop-list-title" aria-busy={loading}>
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <h2 id="workshop-list-title" className="text-2xl first-letter:uppercase sm:text-3xl">
            {listTitle}
          </h2>
          {selectedDay && (
            <button
              type="button"
              onClick={() => setSelectedDay(null)}
              className="flex items-center gap-1.5 rounded-xs border border-line px-3 py-1.5 text-xs font-bold uppercase tracking-[0.05em] text-fg-muted transition-colors hover:border-accent hover:text-accent"
            >
              <X className="h-3.5 w-3.5" aria-hidden />
              {t.workshops.showAll}
            </button>
          )}
        </div>

        {loading && !events && (
          <ul className={LIST}>
            {Array.from({ length: 4 }, (_, i) => (
              <li key={i} className="h-40 animate-pulse rounded-xs bg-surface" />
            ))}
          </ul>
        )}

        {shown && shown.length === 0 && (
          <div className="flex flex-col items-center gap-3 rounded-xs border border-dashed border-line-strong bg-page/60 px-6 py-12 text-center">
            <CalendarX className="h-9 w-9 text-fg-muted" aria-hidden />
            <p className="text-fg-muted">{selectedDay ? t.workshops.emptyDay : t.events.empty}</p>
          </div>
        )}

        {shown && shown.length > 0 && (
          <ul className={LIST}>
            {shown.map((event) => (
              <li key={event.id}>
                <EventCard event={event} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
