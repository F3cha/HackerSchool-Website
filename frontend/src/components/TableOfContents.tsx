import { type RefObject, useEffect, useState } from "react";
import { useLanguage } from "../i18n/context";
import { HEADING_PREFIX } from "./Markdown";

type Heading = { id: string; text: string; level: number };

// A heading counts as being read once it is this close to the top (just under the sticky navbar)
const READING_LINE = 140;

/** The headings inside `contentRef`, with the one being read underlined. Nothing for posts with fewer than two. */
export default function TableOfContents({ contentRef, content }: { contentRef: RefObject<HTMLElement | null>; content: string }) {
  const { t } = useLanguage();
  const [headings, setHeadings] = useState<Heading[]>([]);
  const [current, setCurrent] = useState<string | null>(null);

  useEffect(() => {
    const elements = [...(contentRef.current?.querySelectorAll<HTMLElement>(`:is(h2, h3, h4)[id^="${HEADING_PREFIX}"]`) ?? [])];
    setHeadings(elements.map((el) => ({ id: el.id, text: el.textContent ?? "", level: Number(el.tagName[1]) })));

    // The post loads after the page, so the browser couldn't jump to a linked section by itself
    const hash = decodeURIComponent(window.location.hash.slice(1));
    elements.find((el) => el.id === hash)?.scrollIntoView();

    const update = () => {
      const passed = elements.filter((el) => el.getBoundingClientRect().top <= READING_LINE);
      setCurrent((passed.at(-1) ?? elements[0])?.id ?? null);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [contentRef, content]);

  if (headings.length < 2) return null;

  const top = Math.min(...headings.map((h) => h.level));
  const list = (
    <ul className="space-y-2 border-l border-dotted border-line-strong pl-5">
      {headings.map(({ id, text, level }) => (
        <li key={id} style={{ paddingLeft: `${level - top}rem` }}>
          <a
            href={`#${id}`}
            aria-current={id === current ? "location" : undefined}
            className={`break-words font-normal decoration-accent decoration-2 underline-offset-4 hover:text-accent ${id === current ? "text-fg underline" : "text-fg-muted"}`}
          >
            {text}
          </a>
        </li>
      ))}
    </ul>
  );

  return (
    <aside className="mb-8 lg:order-last lg:mb-0">
      <details className="rounded-lg border border-line bg-surface px-4 py-3 lg:hidden">
        <summary className="cursor-pointer font-bold">{t.blog.contents}</summary>
        <div className="pt-4 pb-1">{list}</div>
      </details>
      <nav aria-label={t.blog.contents} className="sticky top-32 hidden max-h-[calc(100svh-10rem)] overflow-y-auto lg:block">
        {list}
      </nav>
    </aside>
  );
}
