import { ChevronDown, LayoutDashboard, LogIn, LogOut, Menu, UserRound, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { Link, NavLink, useLocation } from "react-router";
import { useAuth } from "../auth/context";
import { useLanguage } from "../i18n/context";
import { initials } from "./MemberCard";
import type { Dictionary } from "../i18n/dictionaries";
import LanguageSwitch from "./LanguageSwitch";

// Labels are keys into the dictionary so they follow the PT/EN switch
type LabelKey = keyof Dictionary["nav"];
type NavItem = { label: LabelKey; to: string };
type NavGroup = { label: LabelKey; items: NavItem[] };
type NavEntry = NavItem | NavGroup;

const NAV: NavEntry[] = [
  { label: "workshops", to: "/workshops" },
  { label: "members", to: "/members" },
  {
    label: "content",
    items: [
      { label: "projects", to: "/projects" },
      { label: "blog", to: "/blog" },
    ],
  },
  { label: "about", to: "/about" },
];

const isGroup = (entry: NavEntry): entry is NavGroup => "items" in entry;

// Top-level items: uppercase, bold, tracked; green when hovered or current
const topLevel = (active: boolean) =>
  `px-4 py-2 text-lg font-bold uppercase tracking-[0.05em] transition-colors ${
    active ? "text-accent" : "text-fg hover:text-accent"
  }`;

export default function Navbar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();
  const { t } = useLanguage();

  // Close the mobile menu whenever the page changes
  useEffect(() => setMobileOpen(false), [location.pathname]);

  return (
    <header className="sticky top-0 z-50 border-b border-line bg-page">
      <nav className="mx-auto flex h-24 max-w-[1200px] items-center justify-between gap-3 px-5" aria-label={t.nav.main}>
        <Link to="/" className="flex shrink-0 items-center gap-2 text-fg hover:text-fg sm:gap-2.5" aria-label={t.nav.home}>
          <img src="/logo.svg" alt="" className="h-9 w-auto max-[319px]:hidden sm:h-12" />
          <span className="font-heading text-xl tracking-tight max-[359px]:text-base sm:text-3xl">HackerSchool</span>
        </Link>

        {/* Full nav from xl: below that the links, language switch and log-in button don't fit on one line */}
        <div className="hidden items-center gap-4 xl:flex">
          <ul className="flex items-center">
            {NAV.map((entry) => (
              <li key={entry.label}>
                {isGroup(entry) ? (
                  <Dropdown group={entry} />
                ) : (
                  <NavLink to={entry.to} className={({ isActive }) => topLevel(isActive)}>
                    {t.nav[entry.label]}
                  </NavLink>
                )}
              </li>
            ))}
          </ul>
          <LanguageSwitch className="border-l border-line pl-4 text-lg" />
          <AccountMenu />
        </div>

        {/* Small screens: the language switch stays visible next to the menu button, which is just the icon on phones */}
        <div className="flex shrink-0 items-center gap-2 sm:gap-3 xl:hidden">
          <LanguageSwitch className="text-base" />
          <button
            type="button"
            className="flex items-center gap-2 rounded-xs bg-white/5 p-2.5 text-base font-bold uppercase tracking-[0.05em] text-fg sm:px-4"
            aria-expanded={mobileOpen}
            aria-controls="mobile-menu"
            onClick={() => setMobileOpen((open) => !open)}
          >
            {mobileOpen ? <X className="h-6 w-6" aria-hidden /> : <Menu className="h-6 w-6" aria-hidden />}
            <span className="sr-only sm:not-sr-only">{t.nav.menu}</span>
          </button>
        </div>
      </nav>

      {mobileOpen && (
        <div id="mobile-menu" className="border-t border-line bg-page xl:hidden">
          <ul className="mx-auto flex max-w-[1200px] flex-col px-5 py-2">
            {NAV.map((entry) => (
              <li key={entry.label} className="border-b border-dotted border-line-strong py-1 last:border-0">
                {isGroup(entry) ? (
                  <MobileGroup group={entry} />
                ) : (
                  <NavLink to={entry.to} className={({ isActive }) => `block ${topLevel(isActive)}`}>
                    {t.nav[entry.label]}
                  </NavLink>
                )}
              </li>
            ))}
          </ul>
          <MobileAccount />
        </div>
      )}
    </header>
  );
}

// Pages where a "log in" link would just point back to the same kind of page
const AUTH_PAGES = ["/login", "/register", "/forgot-password", "/set-password"];

/** Remembers the current page so logging in comes back to it. */
function useLoginState() {
  const location = useLocation();
  return AUTH_PAGES.includes(location.pathname) ? undefined : { from: location.pathname + location.search };
}

// Closes `open` on navigation, a click outside `rootRef`, or Escape
function useDismiss(open: boolean, setOpen: (open: boolean) => void, rootRef: React.RefObject<HTMLElement | null>) {
  const location = useLocation();
  useEffect(() => setOpen(false), [location.pathname, setOpen]);
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, setOpen, rootRef]);
}

// Logged out: a "log in" button. Logged in: the user's initials, opening their name, email and "log out".
function AccountMenu() {
  const { user, logout } = useAuth();
  const { t } = useLanguage();
  const loginState = useLoginState();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const menuId = useId();
  useDismiss(open, setOpen, rootRef);

  if (!user) {
    return (
      <Link to="/login" state={loginState} className="btn">
        <LogIn className="h-4 w-4" aria-hidden />
        {t.nav.login}
      </Link>
    );
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={`${t.nav.account}: ${user.name}`}
        className={`flex h-11 w-11 items-center justify-center overflow-hidden rounded-full border-2 font-heading text-base transition-colors ${
          open ? "border-accent bg-accent text-black" : "border-accent/70 text-accent hover:border-accent"
        }`}
      >
        {user.photoUrl ? <img src={user.photoUrl} alt="" className="h-full w-full object-cover" /> : initials(user.name)}
      </button>
      <div id={menuId} className={`absolute right-0 top-full mt-3 w-72 border border-line bg-surface shadow-lg shadow-black/60 ${open ? "block" : "hidden"}`}>
        <div className="border-b border-line px-5 py-4">
          <p className="truncate font-bold text-fg">{user.name}</p>
          <p className="truncate text-sm text-fg-muted">{user.email}</p>
        </div>
        <Link to="/profile" className="flex w-full items-center gap-2.5 border-b border-line px-5 py-3 font-normal text-fg transition-colors hover:text-accent">
          <UserRound className="h-4 w-4" aria-hidden />
          {t.nav.profile}
        </Link>
        {/* Admins only; the console itself also checks, and the backend checks every request */}
        {user.role === "ADMIN" && (
          <Link to="/admin" className="flex w-full items-center gap-2.5 border-b border-line px-5 py-3 font-normal text-fg transition-colors hover:text-accent">
            <LayoutDashboard className="h-4 w-4" aria-hidden />
            {t.nav.admin}
          </Link>
        )}
        <button
          type="button"
          onClick={logout}
          className="flex w-full items-center gap-2.5 px-5 py-3 text-left text-fg transition-colors hover:text-accent"
        >
          <LogOut className="h-4 w-4" aria-hidden />
          {t.nav.logout}
        </button>
      </div>
    </div>
  );
}

function MobileAccount() {
  const { user, logout } = useAuth();
  const { t } = useLanguage();
  const loginState = useLoginState();
  return (
    <div className="mx-auto max-w-[1200px] border-t border-line px-5 py-4">
      {user ? (
        <>
          <Link to="/profile" className="mb-1 flex items-center gap-2 px-4 py-2 text-lg font-bold uppercase tracking-[0.05em] text-fg hover:text-accent">
            <UserRound className="h-5 w-5" aria-hidden />
            {t.nav.profile}
          </Link>
          {user.role === "ADMIN" && (
            <Link to="/admin" className="mb-3 flex items-center gap-2 px-4 py-2 text-lg font-bold uppercase tracking-[0.05em] text-fg hover:text-accent">
              <LayoutDashboard className="h-5 w-5" aria-hidden />
              {t.nav.admin}
            </Link>
          )}
          <div className="flex items-center justify-between gap-4 px-4">
            <div className="min-w-0">
              <p className="truncate font-bold text-fg">{user.name}</p>
              <p className="truncate text-sm text-fg-muted">{user.email}</p>
            </div>
            <button type="button" onClick={logout} className="flex shrink-0 items-center gap-2 font-bold uppercase tracking-[0.05em] text-fg hover:text-accent">
              <LogOut className="h-4 w-4" aria-hidden />
              {t.nav.logout}
            </button>
          </div>
        </>
      ) : (
        <Link to="/login" state={loginState} className="btn w-full">
          <LogIn className="h-4 w-4" aria-hidden />
          {t.nav.login}
        </Link>
      )}
    </div>
  );
}

// Group in the mobile menu: looks like the other sections, and a tap shows or hides its pages underneath
function MobileGroup({ group }: { group: NavGroup }) {
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const location = useLocation();
  const { t } = useLanguage();
  const active = group.items.some((item) => location.pathname.startsWith(item.to));

  return (
    <>
      <button
        type="button"
        className={`flex w-full items-center justify-between ${topLevel(active || open)}`}
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((value) => !value)}
      >
        {t.nav[group.label]}
        <ChevronDown className={`h-5 w-5 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      <ul id={menuId} className={open ? "block pb-1" : "hidden"}>
        {group.items.map((item) => (
          <li key={item.to}>
            <NavLink
              to={item.to}
              className={({ isActive }) =>
                `block px-8 py-2 text-lg font-normal ${isActive ? "text-accent" : "text-fg hover:text-accent"}`
              }
            >
              {t.nav[item.label]}
            </NavLink>
          </li>
        ))}
      </ul>
    </>
  );
}

// Opens on click or hover; closes on outside click, Escape, or navigation
function Dropdown({ group }: { group: NavGroup }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const location = useLocation();
  const { t } = useLanguage();
  const active = group.items.some((item) => location.pathname.startsWith(item.to));
  useDismiss(open, setOpen, rootRef);

  return (
    <div ref={rootRef} className="relative" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <button
        type="button"
        className={`flex items-center gap-1 ${topLevel(active || open)}`}
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((value) => !value)}
      >
        {t.nav[group.label]}
        <ChevronDown className={`h-5 w-5 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>

      {/* Submenu: grey panel, normal-case items, like the reference site */}
      <div className={`absolute right-0 top-full ${open ? "block" : "hidden"}`}>
        <ul id={menuId} className="w-60 border border-line bg-surface py-2 shadow-lg shadow-black/60">
          {group.items.map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                className={({ isActive }) =>
                  `block px-5 py-2.5 text-lg font-normal transition-colors ${isActive ? "text-accent" : "text-fg hover:text-accent"}`
                }
              >
                {t.nav[item.label]}
              </NavLink>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
