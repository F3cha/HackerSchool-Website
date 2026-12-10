import { CalendarDays, LayoutDashboard, Newspaper, Users } from "lucide-react";
import { Navigate, NavLink, Outlet, useLocation } from "react-router";
import { useAuth } from "../../auth/context";
import { useLanguage } from "../../i18n/context";

const TABS = [
  { to: "/admin", label: "overview", icon: LayoutDashboard, end: true },
  { to: "/admin/workshops", label: "workshops", icon: CalendarDays, end: false },
  { to: "/admin/content", label: "content", icon: Newspaper, end: false },
  { to: "/admin/users", label: "users", icon: Users, end: false },
] as const;

/**
 * Shell of the admin console: title, section tabs and the current section.
 * Only for admins. This only hides the pages: the backend checks the role on every request.
 */
export default function AdminLayout() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const location = useLocation();

  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (user.role !== "ADMIN") return <Navigate to="/" replace />;

  return (
    <main className="mx-auto max-w-[1200px] px-5 py-10">
      <header className="mb-8 flex flex-wrap items-end justify-between gap-6">
        <h1 className="text-3xl sm:text-4xl">{t.admin.title}</h1>
        <nav aria-label={t.admin.sections}>
          <ul className="flex flex-wrap gap-1 rounded-xs border border-line bg-surface p-1">
            {TABS.map(({ to, label, icon: Icon, end }) => (
              <li key={to}>
                <NavLink
                  to={to}
                  end={end}
                  className={({ isActive }) =>
                    `flex items-center gap-2 rounded-xs px-4 py-2 text-sm font-bold uppercase tracking-[0.04em] transition-colors ${
                      isActive ? "bg-button text-black hover:text-black" : "text-fg-muted hover:text-fg"
                    }`
                  }
                >
                  <Icon className="h-4 w-4" aria-hidden />
                  {t.admin.nav[label]}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
      </header>
      <Outlet />
    </main>
  );
}
