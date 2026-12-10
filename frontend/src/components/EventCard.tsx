import { Clock, MapPin } from "lucide-react";
import { Link } from "react-router";
import type { Activity } from "../api/types";
import { useLanguage } from "../i18n/context";

export const localeFor = (lang: string) => (lang === "pt" ? "pt-PT" : "en-GB");

// "2026-12-12" for the day an ISO local date-time falls on, in local time
export function dayKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

// "Free" or "€5,00" in the current language
export function formatPrice(priceCents: number, locale: string, free: string) {
  return priceCents === 0 ? free : new Intl.NumberFormat(locale, { style: "currency", currency: "EUR" }).format(priceCents / 100);
}

/**
 * One workshop/event, linking to its own page. `compact` (home page) shows date, time, place, price and seats;
 * the full card (workshops page) adds the description and the application deadline.
 */
export default function EventCard({ event, compact = false }: { event: Activity; compact?: boolean }) {
  const { t, lang } = useLanguage();
  const locale = localeFor(lang);
  const start = new Date(event.startingTime);
  const end = new Date(event.endingTime);
  const deadline = new Date(event.applicationDeadline);
  const time = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit" });
  const price = formatPrice(event.priceCents, locale, t.events.free);
  const sameDay = dayKey(start) === dayKey(end);
  const registrationOpen = deadline.getTime() > Date.now();

  return (
    // Links are bold and green site-wide (index.css); font-normal/text-fg keep the card's own text styles
    <Link
      to={`/workshops/${event.id}`}
      className="group flex h-full flex-col overflow-hidden rounded-xs border border-line bg-surface-2 font-normal text-fg transition-colors hover:border-accent/60 hover:text-fg"
    >
      {/* Picture, with the date block over its bottom-left corner */}
      <div className="relative aspect-[16/9] overflow-hidden bg-surface">
        {event.photoUrl ? (
          <img
            src={event.photoUrl}
            alt=""
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
          />
        ) : (
          // No picture yet: a dark tile with a faint logo so all cards keep the same shape
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-surface to-surface-2" aria-hidden>
            <img src="/logo.svg" alt="" className="h-1/3 w-auto opacity-15" />
          </div>
        )}
        <div className="absolute bottom-3 left-3 flex w-16 flex-col items-center justify-center rounded-xs bg-page/85 py-2 text-accent shadow-lg backdrop-blur-sm">
          <span className="text-xs font-bold uppercase tracking-[0.08em]">
            {new Intl.DateTimeFormat(locale, { month: "short" }).format(start).replace(".", "")}
          </span>
          <span className="font-heading text-3xl leading-none">{start.getDate()}</span>
          <span className="mt-1 text-[11px] uppercase text-fg-muted">
            {new Intl.DateTimeFormat(locale, { weekday: "short" }).format(start).replace(".", "")}
          </span>
        </div>
      </div>

      <div className="min-w-0 flex-1 p-4">
        <h3 className={`text-lg text-fg transition-colors group-hover:text-accent ${compact ? "truncate" : ""}`} title={event.name}>
          {event.name}
        </h3>
        <p className="mt-1 flex items-center gap-1.5 text-sm text-fg-muted">
          <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden />
          {time.format(start)}–
          {sameDay ? time.format(end) : new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(end)}
        </p>
        {event.location && (
          <p className="mt-0.5 flex items-center gap-1.5 text-sm text-fg-muted">
            <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden />
            <span className="truncate">{event.location}</span>
          </p>
        )}

        {!compact && event.description && <p className="mt-3 line-clamp-3 text-sm text-fg-muted">{event.description}</p>}

        <p className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs font-bold uppercase tracking-[0.05em]">
          <span className="text-accent">{price}</span>
          <span className={event.freeSeats > 0 ? "text-fg-muted" : "text-heading"}>
            {event.freeSeats > 0 ? t.events.seatsLeft(event.freeSeats) : t.events.full}
          </span>
          {!compact && (
            <span className="text-fg-muted">
              {registrationOpen
                ? t.workshops.applyBy(new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" }).format(deadline))
                : t.workshops.registrationClosed}
            </span>
          )}
        </p>
      </div>
    </Link>
  );
}
