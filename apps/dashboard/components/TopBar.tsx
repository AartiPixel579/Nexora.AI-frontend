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
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-5xl items-center gap-6 px-6 py-3">
        <span className="font-semibold text-indigo-700">{user.tenant.name}</span>
        <nav className="flex gap-4 text-sm">
          {LINKS.filter((link) => !link.needs || can(link.needs)).map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={pathname === link.href ? "page" : undefined}
              className={pathname === link.href ? "font-medium text-slate-900" : "text-slate-600"}
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <span className="ml-auto">
          <NotificationBell />
        </span>
        <Link
          href="/settings/profile"
          aria-label={`Profile: ${user.name}`}
          className="text-sm text-slate-600 hover:text-slate-900 hover:underline"
        >
          {user.name} · {user.role}
        </Link>
        <Button variant="secondary" onClick={() => void logout()}>
          Log out
        </Button>
      </div>
    </header>
  );
}
