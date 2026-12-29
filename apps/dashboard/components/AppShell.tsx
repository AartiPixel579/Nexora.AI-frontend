"use client";

/**
 * The frame of every logged-in page (mockup, decision 0010): the dark navy menu on the left
 * (large screens), grouped as Overview / Set up / Operate / Manage, and a slim top bar.
 * On small screens the menu folds into the ☰ button, which opens it as a panel.
 * Links a role cannot use are not shown (`needs`), and hidden features (decision 0031)
 * remove their permission, so their links disappear too.
 */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { useAuth } from "@/lib/auth";
import { useHeartbeat } from "@/lib/availability";
import { useCandidateCount } from "@/lib/candidates";
import { useWaitingCount } from "@/lib/handoff";
import { usePermissions, type Permission } from "@/lib/roles";

import { NotificationBell } from "./NotificationBell";
import { ThemeSwitch } from "./ThemeSwitch";

type NavLink = { href: string; label: string; icon: string; needs?: Permission };
type NavGroup = { label: string; links: NavLink[] };

/** Icon paths (24x24, stroke), as in the mockup */
const ICONS = {
  home: "M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
  book: "M4 5a2 2 0 0 1 2-2h12v18H6a2 2 0 0 1-2-2zM8 7h6M8 11h6",
  spark: "M12 3l2.5 5.5L20 9l-4 4 1 6-5-3-5 3 1-6-4-4 5.5-.5z",
  chat: "M4 5h16v11H9l-5 4z",
  chart: "M4 20V10M10 20V4M16 20v-7M22 20H2",
  code: "M8 8l-4 4 4 4M16 8l4 4-4 4M13 5l-2 14",
  team: "M3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M15 14.5c3 0 6 1.8 6 5.5M9 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM17 11.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z",
  inbox: "M3 13l3-8h12l3 8v6H3zM3 13h5l1 3h6l1-3h5",
  shield: "M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6zM8.5 12l2.5 2.5 4.5-5",
  palette:
    "M12 21a9 9 0 1 1 9-9c0 1.7-1.3 3-3 3h-2a2 2 0 0 0-1 3.7A2 2 0 0 1 12 21zM8.5 10.5h.01M12 7.5h.01M15.5 10.5h.01",
} as const;

/**
 * The menu in the mockup's groups (decision 0010). Only pages that exist; a role sees only
 * what it may open. "Install" is the API keys page (website code, domains, developer keys).
 */
export const GROUPS: NavGroup[] = [
  { label: "Overview", links: [{ href: "/", label: "Home", icon: ICONS.home }] },
  {
    label: "Set up",
    links: [
      { href: "/knowledge", label: "Knowledge", icon: ICONS.book, needs: "viewSources" },
      {
        href: "/settings/branding",
        label: "Branding",
        icon: ICONS.palette,
        needs: "viewBranding",
      },
      { href: "/settings/api-keys", label: "Install", icon: ICONS.code, needs: "manageApiKeys" },
    ],
  },
  {
    label: "Operate",
    links: [
      {
        href: "/handoff",
        label: "Handoff inbox",
        icon: ICONS.inbox,
        needs: "viewHandoffInbox",
      },
      {
        href: "/conversations",
        label: "Conversations",
        icon: ICONS.chat,
        needs: "viewConversations",
      },
      {
        href: "/learned-answers",
        label: "Learned answers",
        icon: ICONS.spark,
        needs: "reviewCandidates",
      },
    ],
  },
  {
    label: "Manage",
    links: [
      { href: "/analytics", label: "Analytics", icon: ICONS.chart, needs: "viewAnalytics" },
      {
        href: "/settings/team",
        label: "Team and query types",
        icon: ICONS.team,
        needs: "manageTeam",
      },
      {
        href: "/settings/roles",
        label: "Roles and permissions",
        icon: ICONS.shield,
        needs: "manageRoles",
      },
    ],
  },
];

export const LINKS: NavLink[] = GROUPS.flatMap((group) => group.links);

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

/** The product mark and name; the company's name underneath. */
function Logo({ company, onDark = false }: { company: string; onDark?: boolean }) {
  return (
    <Link href="/" className="flex min-w-0 items-center gap-2.5">
      <svg aria-hidden="true" viewBox="0 0 30 30" className="h-[30px] w-[30px] shrink-0">
        <rect
          x="1"
          y="1"
          width="28"
          height="28"
          rx="9"
          fill="#13323C"
          stroke="#2FD8E0"
          strokeWidth="1.5"
        />
        <rect x="8" y="10" width="4" height="9" rx="2" fill="#2FD8E0" />
        <rect x="18" y="10" width="4" height="9" rx="2" fill="#2FD8E0" />
      </svg>
      <span className="flex min-w-0 flex-col leading-tight">
        <span
          className={`font-display text-xl font-bold tracking-tight ${
            onDark ? "text-white" : "text-nx-ink dark:text-white"
          }`}
        >
          Nexora.AI
        </span>
        <span
          className={`truncate text-xs ${onDark ? "text-[#9fc0c8]" : "text-nx-muted dark:text-[#9fc0c8]"}`}
        >
          {company}
        </span>
      </span>
    </Link>
  );
}

/** The page is "active" for its own address and the pages under it (not Home for all). */
function isActive(pathname: string, href: string, links: NavLink[]): boolean {
  if (href === "/") return pathname === "/";
  if (pathname !== href && !pathname.startsWith(href + "/")) return false;
  // A page is not active on a deeper address that has its own link
  return !links.some((other) => other.href.length > href.length && pathname.startsWith(other.href));
}

function NavList({ onNavigate }: { onNavigate?: () => void }) {
  const can = usePermissions();
  const pathname = usePathname();
  const groups = GROUPS.map((group) => ({
    ...group,
    links: group.links.filter((link) => !link.needs || can(link.needs)),
  })).filter((group) => group.links.length > 0);
  const shown = groups.flatMap((group) => group.links);
  return (
    <nav aria-label="Main" className="flex flex-col text-sm">
      {groups.map((group, index) => (
        <div key={group.label} className="flex flex-col gap-0.5">
          <p
            className={`px-2.5 pb-1.5 text-[11px] font-semibold tracking-[0.08em] text-[#7fa4ae] uppercase ${
              index === 0 ? "pt-1" : "pt-4"
            }`}
          >
            {group.label}
          </p>
          {group.links.map((link) => {
            const active = isActive(pathname, link.href, shown);
            return (
              <Link
                key={link.href}
                href={link.href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-2.5 rounded-[10px] px-2.5 py-2 transition-colors ${
                  active
                    ? "bg-nx-active text-white"
                    : "text-[#cfe3e8] hover:bg-white/6 hover:text-white"
                }`}
              >
                <Icon path={link.icon} />
                {link.label}
                {link.href === "/learned-answers" ? <WaitingBadge /> : null}
                {link.href === "/handoff" ? <WaitingChatsBadge /> : null}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

/** How many learned answers wait for you (owners and admins decide), as in the mockup. */
function WaitingBadge() {
  const can = usePermissions();
  const waiting = useCandidateCount("pending", can("approveCandidates"));
  if (!waiting.data) return null;
  return (
    <span
      aria-label={`${waiting.data} waiting for review`}
      className="ml-auto rounded-full bg-nx-cyan px-2 py-0.5 text-[11px] font-bold text-nx-navy"
    >
      {waiting.data}
    </span>
  );
}

/** How many handed-over chats wait for someone in my query types (decision 0035). */
function WaitingChatsBadge() {
  const can = usePermissions();
  const waiting = useWaitingCount(can("answerHandoffs"));
  if (!waiting.data) return null;
  return (
    <span
      aria-label={`${waiting.data} chats waiting`}
      className="ml-auto rounded-full bg-nx-cyan px-2 py-0.5 text-[11px] font-bold text-nx-navy"
    >
      {waiting.data}
    </span>
  );
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return (
    (parts[0]?.[0] ?? "") + (parts.length > 1 ? (parts.at(-1)?.[0] ?? "") : "")
  ).toUpperCase();
}

/** Bottom of the menu (mockup): your initials, name and role, log out; and the colour theme. */
function Account({ onNavigate }: { onNavigate?: () => void }) {
  const { user, logout } = useAuth();
  if (!user) return null;
  return (
    <div className="flex flex-col gap-3">
      <ThemeSwitch />
      <div className="flex items-center gap-2.5 border-t border-nx-line-dark px-2.5 pt-3">
        <span
          aria-hidden="true"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#2a4b55] text-[13px] font-semibold text-white"
        >
          {initials(user.name)}
        </span>
        <Link
          href="/settings/profile"
          onClick={onNavigate}
          aria-label={`Profile: ${user.name}`}
          className="flex min-w-0 flex-1 flex-col rounded-md hover:underline"
        >
          <span className="truncate text-[13px] font-semibold text-white">{user.name}</span>
          <span className="text-xs text-[#9fc0c8] capitalize">{user.role.replace("_", " ")}</span>
        </Link>
        <button
          type="button"
          aria-label="Log out"
          onClick={() => void logout()}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[10px] text-[#9fc0c8] hover:bg-white/6 hover:text-white"
        >
          <svg
            aria-hidden="true"
            viewBox="0 0 24 24"
            className="h-[18px] w-[18px]"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.8}
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10" />
          </svg>
        </button>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  // Specialists get handed-over chats while the dashboard is open (decision 0040): no switch
  useHeartbeat();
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
    <div className="min-h-screen lg:pl-[248px]">
      {/* Large screens: the menu stays on the left, dark navy in both themes */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[248px] flex-col gap-4 bg-nx-navy px-3.5 py-5 lg:flex dark:border-r dark:border-nx-line-dark">
        <div className="pr-11 pb-1 pl-2">
          <Logo company={user.tenant.name} onDark />
        </div>
        <div className="flex-1 overflow-y-auto">
          <NavList />
        </div>
        <Account />
      </aside>

      {/* Top bar: ☰ and notifications on small screens. Large screens have no top bar
          (mockup): the bell sits in the menu, right of the logo */}
      <header className="sticky top-0 z-20 flex items-center gap-3 bg-nx-page/90 px-4 py-3 backdrop-blur sm:px-10 lg:pointer-events-none lg:fixed lg:top-0 lg:left-0 lg:z-40 lg:w-[248px] lg:bg-transparent lg:px-3.5 lg:py-5 lg:backdrop-blur-none dark:bg-[#08161c]/90 lg:dark:bg-transparent">
        <button
          ref={menuButton}
          type="button"
          aria-label="Open menu"
          aria-expanded={menuOpen}
          aria-controls="app-menu"
          onClick={() => setOpenedOn(pathname)}
          className="rounded-[10px] border border-nx-field p-2 text-nx-ink lg:hidden dark:border-[#2a4b55] dark:text-[#e6f0f3]"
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
          <Logo company={user.tenant.name} />
        </div>
        <div className="ml-auto flex items-center gap-3 lg:pointer-events-auto">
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
            className="absolute inset-y-0 left-0 flex w-[272px] max-w-[85vw] flex-col gap-4 overflow-y-auto bg-nx-navy px-3.5 py-5 shadow-2xl"
          >
            <div className="flex items-center justify-between gap-2">
              <Logo company={user.tenant.name} onDark />
              <button
                type="button"
                aria-label="Close menu"
                onClick={() => {
                  closeMenu();
                  menuButton.current?.focus();
                }}
                className="rounded-lg p-2 text-[#cfe3e8] hover:bg-white/8"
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

      <main className="flex flex-col gap-4 px-4 pt-2 pb-6 sm:px-8 lg:pt-7">{children}</main>
    </div>
  );
}
