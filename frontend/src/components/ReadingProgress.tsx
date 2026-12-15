import { ArrowUp } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useLanguage } from "../i18n/context";

/** A thin bar at the top of the window that fills as the page scrolls, and a button back to the top. */
export default function ReadingProgress() {
  const { t } = useLanguage();
  const barRef = useRef<HTMLDivElement>(null);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const update = () => {
      const total = document.documentElement.scrollHeight - window.innerHeight;
      // Straight to the DOM: no need to render on every scroll event
      if (barRef.current) barRef.current.style.transform = `scaleX(${total > 0 ? window.scrollY / total : 0})`;
      setScrolled(window.scrollY > window.innerHeight / 2);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, []);

  return (
    <>
      <div ref={barRef} className="fixed inset-x-0 top-0 z-[60] h-1 origin-left bg-accent" style={{ transform: "scaleX(0)" }} aria-hidden />
      {scrolled && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          aria-label={t.blog.toTop}
          title={t.blog.toTop}
          className="fixed bottom-6 right-6 z-40 flex h-12 w-12 items-center justify-center rounded-full border border-line bg-surface/80 text-fg backdrop-blur-sm transition-colors hover:text-accent"
        >
          <ArrowUp className="h-5 w-5" aria-hidden />
        </button>
      )}
    </>
  );
}
