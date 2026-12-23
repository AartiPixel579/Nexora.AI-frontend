"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { useAuth } from "@/lib/auth";
import { usePermissions, type Permission } from "@/lib/roles";

import { NotificationBell } from "./NotificationBell";
import { Button } from "./ui";

/** Links shown in the top bar; `needs` hides a link from roles that cannot use the page. */
const LINKS: { href: string; label: string; needs?: Permission }[] = [
  { href: "/", label: "Home" },
  { href: "/knowledge", label: "Knowledge", needs: "viewSources" },
  { href: "/knowledge/candidates", label: "Learned answers", needs: "reviewCandidates" },
  { href: "/conversations", label: "Conversations", needs: "viewConversations" },
  { href: "/forms", label: "Forms", needs: "viewForms" },
  { href: "/analytics", label: "Analytics", needs: "viewAnalytics" },
  { href: "/settings/api-keys", label: "API keys", needs: "manageApiKeys" },
  { href: "/settings/team", label: "Team", needs: "manageTeam" },
  { href: "/settings/branding", label: "Branding" },
];

export function TopBar() {
  const { user, logout } = useAuth();
  const can = usePermissions();
  const pathname = usePathname();
  if (!user) return null;

  return (
    <header className="sticky top-0 z-30 border-b border-white/12 bg-[#060A14]/75 backdrop-blur-xl">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-4 px-6 py-3">
        <Link href="/" className="flex items-center gap-2.5">
          <span
            aria-hidden="true"
            className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-400 via-sky-500 to-purple-500 text-white shadow-[0_0_18px_rgba(34,211,238,0.45)]"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor">
              <path d="M12 2L14.6 9.4L22 12L14.6 14.6L12 22L9.4 14.6L2 12L9.4 9.4L12 2Z" />
            </svg>
          </span>
          <span className="font-semibold tracking-tight text-white">{user.tenant.name}</span>
        </Link>

        <nav className="flex flex-wrap items-center gap-1 text-sm">
          {LINKS.filter((link) => !link.needs || can(link.needs)).map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={active ? "page" : undefined}
                className={`relative rounded-full px-3 py-1.5 transition-all duration-150 ${
                  active
                    ? "font-semibold text-white"
                    : "text-slate-400 hover:bg-white/5 hover:text-slate-100"
                }`}
              >
                {link.label}
                {active ? (
                  <span
                    aria-hidden="true"
                    className="absolute right-3 bottom-0 left-3 h-0.5 rounded-full bg-gradient-to-r from-cyan-400 to-purple-400 shadow-[0_0_8px_rgba(34,211,238,0.8)]"
                  />
                ) : null}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex items-center gap-3">
          <NotificationBell />
          <Link
            href="/settings/profile"
            aria-label={`Profile: ${user.name}`}
            className="rounded-full border border-white/15 bg-white/8 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-cyan-400/40 hover:text-white"
          >
            {user.name} · {user.role}
          </Link>
          <Button variant="secondary" onClick={() => void logout()}>
            Log out
          </Button>
        </div>
      </div>
    </header>
  );
}
