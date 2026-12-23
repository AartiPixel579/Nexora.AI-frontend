"use client";

/**
 * Shows its content only to logged-in users; others go to /login?next=<this page>. A user who
 * still has a temporary password sees only "Choose your own password" (decision 0029).
 */
import { usePathname, useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";

import { useAuth } from "@/lib/auth";

import { ChooseOwnPassword } from "./auth/ChooseOwnPassword";
import { Spinner } from "./ui";

export function RequireAuth({ children }: { children: ReactNode }) {
  const { status, user } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (status === "anonymous") {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [status, pathname, router]);

  if (status !== "authenticated") return <Spinner />;
  if (user?.must_change_password) return <ChooseOwnPassword />;
  return <>{children}</>;
}
