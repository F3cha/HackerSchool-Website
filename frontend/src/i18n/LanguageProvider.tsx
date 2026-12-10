import { useEffect, useMemo, useState, type ReactNode } from "react";
import { LanguageContext } from "./context";
import { dictionaries, LANGS, type Lang } from "./dictionaries";

const STORAGE_KEY = "hs-lang";

// Saved choice first; otherwise Portuguese, like the old site, unless the browser asks for another language
function initialLang(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && LANGS.includes(saved as Lang)) return saved as Lang;
  } catch {
    // Storage can be blocked (private mode); fall through to the browser language
  }
  const browser = navigator.language?.toLowerCase() ?? "pt";
  return browser.startsWith("pt") || !browser ? "pt" : "en";
}

export default function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(initialLang);

  useEffect(() => {
    document.documentElement.lang = lang === "pt" ? "pt-PT" : "en";
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // Not saving is fine; the choice still applies for this visit
    }
  }, [lang]);

  const value = useMemo(() => ({ lang, setLang, t: dictionaries[lang] }), [lang]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}
