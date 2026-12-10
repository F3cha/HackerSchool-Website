import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useLanguage } from "../i18n/context";

export type Slide = { src: string; alt: string };

type Props = {
  slides: Slide[];
  /** Time each photo stays before moving on, in ms */
  interval?: number;
  label: string;
};

const SWIPE_THRESHOLD = 50;

/**
 * Crossfading photo carousel. Cycles on its own; the arrows, the dots, swiping and the
 * arrow keys change photo too. Auto-play pauses while hovered or focused, can be paused
 * with the button, and is off for people who prefer reduced motion.
 */
export default function Carousel({ slides, interval = 5000, label }: Props) {
  const { t } = useLanguage();
  const [index, setIndex] = useState(0);
  const [userPaused, setUserPaused] = useState(() => window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [tabHidden, setTabHidden] = useState(document.hidden);
  const swipeStartX = useRef<number | null>(null);

  const count = slides.length;
  const goTo = useCallback((next: number) => setIndex(((next % count) + count) % count), [count]);
  const next = useCallback(() => goTo(index + 1), [goTo, index]);
  const prev = useCallback(() => goTo(index - 1), [goTo, index]);

  const playing = count > 1 && !userPaused && !hovered && !focused && !tabHidden;

  // Restarting the timer on every index change means a manual click gets a full interval too
  useEffect(() => {
    if (!playing) return;
    const timer = window.setTimeout(next, interval);
    return () => window.clearTimeout(timer);
  }, [playing, next, interval]);

  useEffect(() => {
    const onVisibility = () => setTabHidden(document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "ArrowRight") next();
    else if (event.key === "ArrowLeft") prev();
  };

  const onPointerDown = (event: React.PointerEvent) => {
    if (event.pointerType !== "mouse") swipeStartX.current = event.clientX;
  };
  const onPointerUp = (event: React.PointerEvent) => {
    if (swipeStartX.current === null) return;
    const delta = event.clientX - swipeStartX.current;
    swipeStartX.current = null;
    if (delta <= -SWIPE_THRESHOLD) next();
    else if (delta >= SWIPE_THRESHOLD) prev();
  };

  if (count === 0) return null;

  return (
    <section
      aria-roledescription="carousel"
      aria-label={label}
      className="group relative overflow-hidden bg-surface select-none"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node)) setFocused(false);
      }}
      onKeyDown={onKeyDown}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={() => (swipeStartX.current = null)}
    >
      {/* Announce slide changes only when they come from the user, not from auto-play */}
      {/* Wide banner shape; never taller than 65% of the screen */}
      <div
        className="relative aspect-[16/9] max-h-[65svh] w-full sm:aspect-[21/9] lg:aspect-[3/1]"
        aria-live={playing ? "off" : "polite"}
      >
        {slides.map((slide, i) => (
          <div
            key={slide.src}
            role="group"
            aria-roledescription="slide"
            aria-label={t.carousel.slideOf(i + 1, count)}
            aria-hidden={i !== index}
            className={`absolute inset-0 transition-opacity duration-700 ease-out ${i === index ? "opacity-100" : "opacity-0"}`}
          >
            <img
              src={slide.src}
              alt={slide.alt}
              loading={i === 0 ? "eager" : "lazy"}
              decoding="async"
              draggable={false}
              className={`h-full w-full object-cover transition-transform duration-[6000ms] ease-out ${
                i === index ? "scale-105" : "scale-100"
              }`}
            />
          </div>
        ))}
        {/* Dim every photo a bit, plus a darker bottom edge so the dots stay visible */}
        <div className="pointer-events-none absolute inset-0 bg-black/35" />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/60 to-transparent" />
      </div>

      {count > 1 && (
        <>
          <ArrowButton side="left" onClick={prev} label={t.carousel.previous} />
          <ArrowButton side="right" onClick={next} label={t.carousel.next} />

          <div className="absolute inset-x-0 bottom-4 flex items-center justify-center gap-2">
            {slides.map((slide, i) => (
              <button
                key={slide.src}
                type="button"
                onClick={() => goTo(i)}
                aria-label={t.carousel.showPhoto(i + 1, count)}
                aria-current={i === index}
                className={`h-2.5 rounded-full transition-all duration-300 ${
                  i === index ? "w-7 bg-button" : "w-2.5 bg-white/60 hover:bg-white"
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={() => setUserPaused((value) => !value)}
            aria-label={userPaused ? t.carousel.play : t.carousel.pause}
            className="absolute right-4 bottom-3 rounded-full bg-black/35 p-1.5 text-white backdrop-blur-sm transition-colors hover:bg-black/55"
          >
            {userPaused ? <Play className="h-4 w-4" aria-hidden /> : <Pause className="h-4 w-4" aria-hidden />}
          </button>
        </>
      )}
    </section>
  );
}

function ArrowButton({ side, onClick, label }: { side: "left" | "right"; onClick: () => void; label: string }) {
  const Icon = side === "left" ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={`absolute top-1/2 ${side === "left" ? "left-3 sm:left-5" : "right-3 sm:right-5"} -translate-y-1/2 rounded-full bg-white/80 p-2 text-black shadow-md backdrop-blur-sm transition hover:bg-white sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100`}
    >
      <Icon className="h-6 w-6" aria-hidden />
    </button>
  );
}
