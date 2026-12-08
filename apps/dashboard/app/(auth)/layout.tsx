"use client";

/**
 * Login and sign-up pages: a centred card.
 * Someone who arrives already logged in goes straight to the dashboard. After logging in
 * or signing up here, the form itself decides where to go (e.g. sign-up -> onboarding).
 */
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";

import { Spinner } from "@/components/ui";
import { useAuth } from "@/lib/auth";

export default function AuthLayout({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const router = useRouter();
  // Becomes true once the form was shown to a logged-out visitor, and stays true
  const [formShown, setFormShown] = useState(false);
  if (status === "anonymous" && !formShown) setFormShown(true);

  useEffect(() => {
    if (status === "authenticated" && !formShown) router.replace("/");
  }, [status, formShown, router]);

  if (!formShown) return <Spinner />;
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 p-6">
      <p className="text-center text-2xl font-semibold text-indigo-700">Nexora.AI</p>
      {children}
    </main>
  );
}
