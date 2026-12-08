"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { useAuth } from "@/lib/auth";

import { Button } from "./ui";

const LINKS = [
  { href: "/", label: "Home" },
  { href: "/settings/branding", label: "Branding" },
];

export function TopBar() {
  const { user, logout } = useAuth();
  const pathname = usePathname();
  if (!user) return null;

  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-5xl items-center gap-6 px-6 py-3">
        <span className="font-semibold text-indigo-700">{user.tenant.name}</span>
        <nav className="flex gap-4 text-sm">
          {LINKS.map((link) => (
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
        <span className="ml-auto text-sm text-slate-600">
          {user.name} · {user.role}
        </span>
        <Button variant="secondary" onClick={() => void logout()}>
          Log out
        </Button>
      </div>
    </header>
  );
}
