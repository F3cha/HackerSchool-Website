import { Fragment, type ReactNode } from "react";
import { Link } from "react-router";
import { site } from "../config/site";
import { useLanguage } from "../i18n/context";

const CNPD_URL = "https://www.cnpd.pt";

/** Turns {email}, {profile} and {cnpd} in the policy text into links. */
function useRichText() {
  const { t, lang } = useLanguage();
  const links: Record<string, ReactNode> = {
    email: <a href={`mailto:${site.email}`}>{site.email}</a>,
    profile: <Link to="/profile">{lang === "pt" ? "perfil" : t.nav.profile}</Link>,
    cnpd: (
      <a href={CNPD_URL} target="_blank" rel="noreferrer">
        CNPD
      </a>
    ),
  };
  return (text: string) =>
    text.split(/(\{\w+\})/).map((part, i) => <Fragment key={i}>{links[part.slice(1, -1)] ?? part}</Fragment>);
}

/** /privacy: what the site collects, why, and the user's GDPR rights. Linked from the footer and the sign-up form. */
export default function Privacy() {
  const { t } = useLanguage();
  const p = t.privacy;
  const rich = useRichText();

  return (
    <main className="mx-auto max-w-[760px] px-5 py-12">
      <h1 className="text-4xl sm:text-5xl">{p.title}</h1>
      <p className="mt-3 text-sm text-fg-muted">{p.updated}</p>
      <p className="mt-6 text-lg text-fg">{p.intro}</p>

      <div className="mt-10 space-y-10">
        {p.sections.map((section) => (
          <section key={section.title}>
            <h2 className="text-2xl">{section.title}</h2>
            {section.body?.map((paragraph) => (
              <p key={paragraph} className="mt-3 leading-relaxed text-fg-muted">
                {rich(paragraph)}
              </p>
            ))}
            {section.list && (
              <ul className="mt-3 list-disc space-y-2 pl-5 leading-relaxed text-fg-muted marker:text-accent">
                {section.list.map((item) => (
                  <li key={item}>{rich(item)}</li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
    </main>
  );
}
