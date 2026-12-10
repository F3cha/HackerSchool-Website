import { useLanguage } from "../i18n/context";
import { LANGS } from "../i18n/dictionaries";

/** PT | EN toggle. The current language is green; the other is a button to switch. */
export default function LanguageSwitch({ className = "" }: { className?: string }) {
  const { lang, setLang, t } = useLanguage();

  return (
    <div role="group" aria-label={t.lang.label} className={`flex items-center font-bold uppercase tracking-[0.05em] ${className}`}>
      {LANGS.map((option, i) => (
        <span key={option} className="flex items-center">
          {i > 0 && (
            <span className="px-1 text-line-strong" aria-hidden>
              |
            </span>
          )}
          <button
            type="button"
            onClick={() => setLang(option)}
            aria-pressed={lang === option}
            aria-label={t.lang[option]}
            lang={option}
            className={`rounded-xs px-1.5 py-1 transition-colors ${
              lang === option ? "text-accent" : "text-fg-muted hover:text-fg"
            }`}
          >
            {option.toUpperCase()}
          </button>
        </span>
      ))}
    </div>
  );
}
