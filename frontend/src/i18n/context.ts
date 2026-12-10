import { createContext, useContext } from "react";
import type { Dictionary, Lang } from "./dictionaries";

export type LanguageContextValue = {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: Dictionary;
};

export const LanguageContext = createContext<LanguageContextValue | null>(null);

/** Current language, a setter, and the strings for that language: `const { t } = useLanguage(); t.nav.members` */
export function useLanguage(): LanguageContextValue {
  const value = useContext(LanguageContext);
  if (!value) throw new Error("useLanguage must be used inside <LanguageProvider>");
  return value;
}
