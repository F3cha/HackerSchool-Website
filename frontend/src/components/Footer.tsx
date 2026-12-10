import { Facebook, Github, Instagram, Mail, MapPin } from "lucide-react";
import { Link } from "react-router";
import { site } from "../config/site";
import { useLanguage } from "../i18n/context";

const SOCIALS = [
  { name: "Instagram", href: site.socials.instagram, Icon: Instagram },
  { name: "GitHub", href: site.socials.github, Icon: Github },
  { name: "Facebook", href: site.socials.facebook, Icon: Facebook },
];

const heading = "mb-4 text-sm font-bold uppercase tracking-[0.08em] text-fg";
const link = "font-normal text-fg-muted hover:text-accent";

export default function Footer() {
  const { t } = useLanguage();

  return (
    <footer className="border-t border-line bg-surface-2">
      <div className="mx-auto grid max-w-[1200px] gap-10 px-5 py-14 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr]">
        <div>
          <Link to="/" className="flex items-center gap-2.5 text-fg hover:text-fg" aria-label={t.nav.home}>
            <img src="/logo.svg" alt="" className="h-10 w-auto" />
            <span className="font-heading text-2xl tracking-tight">HackerSchool</span>
          </Link>
          <p className="mt-4 font-heading text-lg text-accent">Break. Learn. Build.</p>
          <p className="mt-2 max-w-xs text-sm text-fg-muted">{t.footer.about}</p>
        </div>

        <nav aria-label={t.footer.explore}>
          <h2 className={heading}>{t.footer.explore}</h2>
          <ul className="space-y-2">
            <li><Link to="/workshops" className={link}>{t.nav.workshops}</Link></li>
            <li><Link to="/members" className={link}>{t.nav.members}</Link></li>
            <li><Link to="/projects" className={link}>{t.nav.projects}</Link></li>
            <li><Link to="/blog" className={link}>{t.nav.blog}</Link></li>
            <li><Link to="/about" className={link}>{t.nav.about}</Link></li>
            <li><Link to="/privacy" className={link}>{t.footer.privacy}</Link></li>
          </ul>
        </nav>

        <div>
          <h2 className={heading}>{t.footer.contact}</h2>
          <ul className="space-y-3">
            <li>
              <a href={`mailto:${site.email}`} className={`flex items-start gap-2 break-all ${link}`}>
                <Mail className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                {site.email}
              </a>
            </li>
            <li>
              <a href={site.labMapsUrl} target="_blank" rel="noreferrer" className={`flex items-start gap-2 ${link}`}>
                <MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                {t.footer.lab}
              </a>
            </li>
          </ul>
        </div>

        <div>
          <h2 className={heading}>{t.footer.follow}</h2>
          <ul className="flex gap-2">
            {SOCIALS.map(({ name, href, Icon }) => (
              <li key={name}>
                <a
                  href={href}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={name}
                  className="flex h-10 w-10 items-center justify-center text-fg-muted transition-colors hover:text-accent"
                >
                  <Icon className="h-6 w-6" aria-hidden />
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="border-t border-line">
        <p className="mx-auto max-w-[1200px] px-5 py-5 text-xs text-fg-muted">
          © {new Date().getFullYear()} HackerSchool · Instituto Superior Técnico
        </p>
      </div>
    </footer>
  );
}
