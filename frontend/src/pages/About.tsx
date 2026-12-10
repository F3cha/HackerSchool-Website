import { Lightbulb, Target, CalendarDays } from "lucide-react";
import type { ReactNode } from "react";
import { useLanguage } from "../i18n/context";

// Same three sections as the old site's "Sobre nós" page, with its original text
export default function About() {
  const { t } = useLanguage();
  const a = t.about;

  return (
    <main className="mx-auto max-w-[1200px] px-5 py-14">
      <header className="mb-10 max-w-2xl">
        <p className="font-heading text-lg text-accent">Break. Learn. Build.</p>
        <h1 className="mt-2 text-4xl sm:text-5xl">{t.nav.about}</h1>
      </header>

      <div className="grid gap-5 lg:grid-cols-2">
        <Section number="01" icon={<Lightbulb className="h-6 w-6" aria-hidden />} title={a.whatIs.title}>
          <p>{a.whatIs.p1}</p>
          <p>{a.whatIs.p2}</p>
        </Section>

        <Section number="02" icon={<Target className="h-6 w-6" aria-hidden />} title={a.objectives.title}>
          <p>{a.objectives.p1}</p>
          <p>{a.objectives.p2}</p>
          <p>{a.objectives.p3}</p>
        </Section>

        <Section number="03" icon={<CalendarDays className="h-6 w-6" aria-hidden />} title={a.events.title} wide>
          <p>{a.events.p1}</p>
        </Section>
      </div>
    </main>
  );
}

function Section({ number, icon, title, wide = false, children }: {
  number: string;
  icon: ReactNode;
  title: string;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <section className={`rounded-xs border border-line bg-surface p-7 sm:p-9 ${wide ? "lg:col-span-2" : ""}`}>
      <div className="mb-5 flex items-center gap-3 text-accent">
        {icon}
        <span className="text-sm font-bold tracking-[0.08em] text-fg-muted">{number}</span>
      </div>
      <h2 className="mb-4 text-2xl sm:text-3xl">{title}</h2>
      <div className="space-y-4 text-fg-muted">{children}</div>
    </section>
  );
}
