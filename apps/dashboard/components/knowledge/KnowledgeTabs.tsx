"use client";

/**
 * The tabs at the top of Knowledge (decision 0011): the sources, and the knowledge settings
 * (website reading, sources in the chat) that used to sit in Branding.
 */
import Link from "next/link";
import { usePathname } from "next/navigation";

import { usePermissions } from "@/lib/roles";

const TABS = [
  { href: "/knowledge", label: "Sources", needs: "viewSources" },
  { href: "/knowledge/settings", label: "Settings", needs: "viewKnowledgeSettings" },
] as const;

export function KnowledgeTabs() {
  const pathname = usePathname();
  const can = usePermissions();
  const tabs = TABS.filter((tab) => can(tab.needs));
  if (tabs.length < 2) return null;

  return (
    <nav
      aria-label="Knowledge"
      className="flex gap-1 border-b border-nx-line dark:border-nx-line-dark"
    >
      {tabs.map((tab) => {
        const current = pathname === tab.href;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={current ? "page" : undefined}
            className={`-mb-px border-b-2 px-4 py-2.5 text-sm font-semibold transition-colors ${
              current
                ? "border-nx-teal text-nx-teal dark:border-nx-cyan dark:text-nx-cyan"
                : "border-transparent text-nx-muted hover:text-nx-ink dark:text-[#9fc0c8] dark:hover:text-white"
            }`}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
