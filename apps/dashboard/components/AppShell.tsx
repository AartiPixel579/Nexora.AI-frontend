"use client";

/**
 * The frame of every logged-in page: the menu on the left (large screens) and a top bar.
 * On small screens the menu folds into the ☰ button, which opens it as a panel.
 * Links a role cannot use are not shown (`needs`), and hidden features (decision 0031)
 * remove their permission, so their links disappear too.
 */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { useAuth } from "@/lib/auth";
import { usePermissions, type Permission } from "@/lib/roles";

import { NotificationBell } from "./NotificationBell";
import { ThemeSwitch } from "./ThemeSwitch";
import { Button } from "./ui";

type NavLink = { href: string; label: string; icon: string; needs?: Permission };

/** Icon paths (24x24, stroke) */
const ICONS = {
  home: "M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10",
  book: "M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 5v16M8 7h7",
  spark: "M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z",
  chat: "M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z",
  form: "M6 3h9l5 5v13H6zM14 3v6h6M9 13h7M9 17h5",
  chart: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  key: "M15 7a4 4 0 1 1-3.9 4.9L3 20v-3h3v-3h3l2.1-2.1A4 4 0 0 1 15 7z",
  team: "M16 19v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1M9 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM22 19v-1a4 4 0 0 0-3-3.9M16 4.1a3 3 0 0 1 0 5.8",
  brush: "M9 15c-2 0-4 1.5-4 4 2 0 4-1 4-1M14 4l6 6-8 8-6-6z",
} as const;

export const LINKS: NavLink[] = [
  { href: "/", label: "Home", icon: ICONS.home },
  { href: "/knowledge", label: "Knowledge", icon: ICONS.book, needs: "viewSources" },
  {
    href: "/knowledge/candidates",
    label: "Learned answers",
    icon: ICONS.spark,
    needs: "reviewCandidates",
  },
  {
    href: "/conversations",
    label: "Conversations",
    icon: ICONS.chat,
    needs: "viewConversations",
  },
  { href: "/forms", label: "Forms", icon: ICONS.form, needs: "viewForms" },
  { href: "/analytics", label: "Analytics", icon: ICONS.chart, needs: "viewAnalytics" },
  { href: "/settings/api-keys", label: "API keys", icon: ICONS.key, needs: "manageApiKeys" },
  { href: "/settings/team", label: "Team", icon: ICONS.team, needs: "manageTeam" },
  { href: "/settings/branding", label: "Branding", icon: ICONS.brush, needs: "viewBranding" },
];

function Icon({ path }: { path: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="h-[18px] w-[18px] shrink-0"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={path} />
    </svg>
  );
}

function Logo({ name }: { name: string }) {
  return (
    <Link href="/" className="flex min-w-0 items-center gap-2.5">
      <span
        aria-hidden="true"
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 via-sky-500 to-purple-500 text-white shadow-[0_0_18px_rgba(34,211,238,0.35)]"
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor">
          <path d="M12 2L14.6 9.4L22 12L14.6 14.6L12 22L9.4 14.6L2 12L9.4 9.4L12 2Z" />
        </svg>
      </span>
      <span className="truncate font-semibold tracking-tight text-slate-900 dark:text-white">
        {name}
      </span>
    </Link>
  );
}

/** The page is "active" for its own address and the pages under it (not Home for all). */
function isActive(pathname: string, href: string, links: NavLink[]): boolean {
  if (href === "/") return pathname === "/";
  if (pathname !== href && !pathname.startsWith(href + "/")) return false;
  // "/knowledge" is not active on "/knowledge/candidates", which has its own link
  return !links.some((other) => other.href.length > href.length && pathname.startsWith(other.href));
}

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const can = usePermissions();
  const pathname = usePathname();
  const shown = LINKS.filter((link) => !link.needs || can(link.needs));
  return (
    <nav aria-label="Main" className="flex flex-col gap-0.5 text-sm">
      {shown.map((link) => {
        const active = isActive(pathname, link.href, shown);
        return (
          <Link
            key={link.href}
            href={link.href}
            onClick={onNavigate}
            aria-current={active ? "page" : undefined}
            className={`flex items-center gap-3 rounded-lg px-3 py-2 transition-colors ${
              active
                ? "bg-slate-900 font-semibold text-white dark:bg-gradient-to-r dark:from-cyan-400/18 dark:to-purple-500/14 dark:text-white dark:ring-1 dark:ring-cyan-400/30"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-white/6 dark:hover:text-white"
            }`}
          >
            <Icon path={link.icon} />
            {link.label}
          </Link>
        );
      })}
    </nav>
  );
}

function Account({ onNavigate }: { onNavigate?: () => void }) {
  const { user, logout } = useAuth();
  if (!user) return null;
  return (
    <div className="flex flex-col gap-3 border-t border-slate-200 pt-4 dark:border-white/10">
      <ThemeSwitch />
      <Link
        href="/settings/profile"
        onClick={onNavigate}
        aria-label={`Profile: ${user.name}`}
        className="flex flex-col rounded-lg px-3 py-2 text-sm hover:bg-slate-100 dark:hover:bg-white/6"
      >
        <span className="truncate font-medium text-slate-900 dark:text-white">{user.name}</span>
        <span className="text-xs text-slate-500 capitalize dark:text-slate-400">
          {user.role.replace("_", " ")}
        </span>
      </Link>
      <Button variant="secondary" onClick={() => void logout()}>
        Log out
      </Button>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const pathname = usePathname();
  // The phone menu remembers the page it was opened on: a new page closes it by itself
  const [openedOn, setOpenedOn] = useState<string | null>(null);
  const menuOpen = openedOn === pathname;
  const closeMenu = () => setOpenedOn(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    panel.current?.querySelector<HTMLElement>("a, button")?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpenedOn(null);
        menuButton.current?.focus();
      }
    }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  if (!user) return null;

  return (
    <div className="min-h-screen lg:pl-64">
      {/* Large screens: the menu stays on the left */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col gap-6 border-r border-slate-200 bg-white/85 px-4 py-5 backdrop-blur-xl lg:flex dark:border-white/10 dark:bg-[#070C18]/85">
        <Logo name={user.tenant.name} />
        <div className="flex-1 overflow-y-auto">
          <NavList />
        </div>
        <Account />
      </aside>

      {/* Top bar: ☰ on small screens; notifications everywhere */}
      <header className="sticky top-0 z-20 flex items-center gap-3 border-b border-slate-200 bg-white/80 px-4 py-3 backdrop-blur-xl sm:px-6 dark:border-white/10 dark:bg-[#060A14]/75">
        <button
          ref={menuButton}
          type="button"
          aria-label="Open menu"
          aria-expanded={menuOpen}
          aria-controls="app-menu"
          onClick={() => setOpenedOn(pathname)}
          className="rounded-lg border border-slate-200 p-2 text-slate-700 lg:hidden dark:border-white/12 dark:text-slate-200"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
          >
            <path d="M4 6h16M4 12h16M4 18h16" />
          </svg>
        </button>
        <div className="min-w-0 lg:hidden">
          <Logo name={user.tenant.name} />
        </div>
        <div className="ml-auto flex items-center gap-3">
          <NotificationBell />
        </div>
      </header>

      {/* Small screens: the menu as a panel from the left */}
      {menuOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            type="button"
            aria-label="Close menu"
            tabIndex={-1}
            onClick={closeMenu}
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
          />
          <div
            id="app-menu"
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col gap-6 overflow-y-auto bg-white px-4 py-5 shadow-2xl dark:bg-[#070C18]"
          >
            <div className="flex items-center justify-between gap-2">
              <Logo name={user.tenant.name} />
              <button
                type="button"
                aria-label="Close menu"
                onClick={() => {
                  closeMenu();
                  menuButton.current?.focus();
                }}
                className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-white/8"
              >
                <svg
                  aria-hidden="true"
                  viewBox="0 0 24 24"
                  className="h-5 w-5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  strokeLinecap="round"
                >
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="flex-1">
              <NavList onNavigate={closeMenu} />
            </div>
            <Account onNavigate={closeMenu} />
          </div>
        </div>
      ) : null}

      <main className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8">
        {children}
      </main>
    </div>
  );
}
