import { ChevronLeft, ChevronRight } from "lucide-react";
import { useMemo, useState } from "react";
import type { Activity } from "../api/types";
import { useLanguage } from "../i18n/context";
import { dayKey, localeFor } from "./EventCard";

type Props = {
  events: Activity[];
  selectedDay: string | null;
  onSelectDay: (day: string | null) => void;
};

const MAX_CHIPS = 2;

// Every day an event covers, so multi-day events (hackathons) show on each of their days
function eventsByDay(events: Activity[]) {
  const map = new Map<string, Activity[]>();
  for (const event of events) {
    const day = new Date(event.startingTime);
    day.setHours(0, 0, 0, 0);
    const end = new Date(event.endingTime);
    while (day <= end) {
      const key = dayKey(day);
      map.set(key, [...(map.get(key) ?? []), event]);
      day.setDate(day.getDate() + 1);
    }
  }
  return map;
}

/**
 * Month view. Days with workshops are buttons that filter the list below; empty days are plain text.
 * Weeks start on Monday. Desktop shows workshop names in the cells, phones show dots.
 * On desktop it grows to fill a flex column parent, the weeks sharing the height equally.
 */
export default function WorkshopCalendar({ events, selectedDay, onSelectDay }: Props) {
  const { t, lang } = useLanguage();
  const locale = localeFor(lang);
  const today = new Date();
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));

  const byDay = useMemo(() => eventsByDay(events), [events]);

  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  // Monday = 0 ... Sunday = 6
  const leadingBlanks = (new Date(year, monthIndex, 1).getDay() + 6) % 7;
  const cells = [...Array.from({ length: leadingBlanks }, () => null), ...Array.from({ length: daysInMonth }, (_, i) => i + 1)];

  // Weekday names starting on Monday (2024-01-01 was a Monday)
  const weekdays = Array.from({ length: 7 }, (_, i) =>
    new Intl.DateTimeFormat(locale, { weekday: "short" }).format(new Date(2024, 0, 1 + i)).replace(".", ""),
  );
  const monthTitle = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(month);
  const fullDate = new Intl.DateTimeFormat(locale, { weekday: "long", day: "numeric", month: "long" });
  const todayKey = dayKey(today);

  const changeMonth = (delta: number) => setMonth(new Date(year, monthIndex + delta, 1));

  return (
    <section className="rounded-xs border border-line bg-surface p-4 sm:p-6 lg:flex lg:flex-1 lg:flex-col lg:p-5" aria-labelledby="calendar-title">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h2 id="calendar-title" className="text-xl capitalize min-[390px]:text-2xl sm:text-3xl" aria-live="polite">
          {monthTitle}
        </h2>
        <div className="ml-auto flex items-center gap-1">
          <button
            type="button"
            onClick={() => setMonth(new Date(today.getFullYear(), today.getMonth(), 1))}
            className="mr-2 rounded-xs px-3 py-1.5 text-xs font-bold uppercase tracking-[0.05em] text-fg-muted transition-colors hover:bg-white/5 hover:text-fg"
          >
            {t.workshops.today}
          </button>
          <button type="button" onClick={() => changeMonth(-1)} aria-label={t.workshops.previousMonth} className="rounded-xs p-2 text-fg-muted transition-colors hover:bg-white/5 hover:text-fg">
            <ChevronLeft className="h-5 w-5" aria-hidden />
          </button>
          <button type="button" onClick={() => changeMonth(1)} aria-label={t.workshops.nextMonth} className="rounded-xs p-2 text-fg-muted transition-colors hover:bg-white/5 hover:text-fg">
            <ChevronRight className="h-5 w-5" aria-hidden />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 sm:gap-1.5 lg:flex-1 lg:auto-rows-[1fr] lg:grid-rows-[auto]">
        {weekdays.map((name) => (
          <div key={name} className="pb-2 text-center text-[11px] font-bold uppercase tracking-[0.08em] text-fg-muted sm:text-xs" aria-hidden>
            {/* Portuguese "short" names are whole words (segunda), too wide for a phone */}
            <span className="sm:hidden">{name.slice(0, 3)}</span>
            <span className="hidden sm:inline">{name}</span>
          </div>
        ))}

        {cells.map((day, i) => {
          if (day === null) return <div key={`blank-${i}`} aria-hidden />;
          const key = dayKey(new Date(year, monthIndex, day));
          const dayEvents = byDay.get(key) ?? [];
          const isToday = key === todayKey;
          const isSelected = key === selectedDay;
          const isPast = key < todayKey;
          const base = "relative flex aspect-square flex-col rounded-xs border p-1 text-left sm:p-1.5 lg:aspect-auto lg:min-h-12 lg:[@media(max-height:800px)]:flex-row lg:[@media(max-height:800px)]:gap-1.5";
          const number = (
            <span
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs sm:text-sm ${
                isToday ? "bg-accent font-bold text-black" : isPast ? "text-fg-muted/60" : "text-fg"
              }`}
            >
              {day}
            </span>
          );

          if (dayEvents.length === 0) {
            return (
              <div key={key} className={`${base} border-transparent`}>
                {number}
              </div>
            );
          }

          return (
            <button
              key={key}
              type="button"
              onClick={() => onSelectDay(isSelected ? null : key)}
              aria-pressed={isSelected}
              aria-label={`${fullDate.format(new Date(year, monthIndex, day))}: ${t.workshops.countOnDay(dayEvents.length)}`}
              className={`${base} transition-colors ${
                isSelected ? "border-accent bg-accent/15" : "border-line bg-surface-2 hover:border-accent/60"
              } ${isPast ? "opacity-70" : ""}`}
            >
              {number}
              {/* Phones and tablets: a dot per workshop */}
              <span className="mt-auto flex gap-0.5 self-center pb-0.5 lg:hidden" aria-hidden>
                {dayEvents.slice(0, 3).map((event) => (
                  <span key={event.id} className="h-1.5 w-1.5 rounded-full bg-accent" />
                ))}
              </span>
              {/* Desktop: workshop names, beside the number instead of under it on short screens */}
              <span className="mt-1 hidden w-full min-w-0 flex-col gap-1 lg:flex lg:[@media(max-height:800px)]:mt-0" aria-hidden>
                {dayEvents.slice(0, MAX_CHIPS).map((event) => (
                  <span key={event.id} className="truncate rounded-xs bg-accent/15 px-1.5 py-0.5 text-[11px] font-bold text-accent">
                    {event.name}
                  </span>
                ))}
                {dayEvents.length > MAX_CHIPS && (
                  <span className="px-1.5 text-[11px] text-fg-muted">+{dayEvents.length - MAX_CHIPS}</span>
                )}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
