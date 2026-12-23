"use client";

/**
 * Shown instead of the dashboard while the password is still the temporary one an owner/admin
 * chose (decision 0029). The backend refuses everything else until it is changed.
 */
import { useAuth } from "@/lib/auth";

import { Button, Card } from "../ui";
import { NewPasswordForm } from "./NewPasswordForm";

export function ChooseOwnPassword() {
  const { user, logout } = useAuth();
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 p-6">
      <p className="text-center text-2xl font-semibold text-indigo-700">Nexora.AI</p>
      <Card title="Choose your own password">
        <div className="flex flex-col gap-4">
          <p className="text-sm text-slate-600">
            Welcome{user ? `, ${user.name}` : ""}! Your password was set by your company&apos;s
            owner or admin. Choose your own to continue; only you will know it.
          </p>
          <NewPasswordForm currentLabel="Password you got" submitLabel="Save and continue" />
          <Button variant="secondary" onClick={() => void logout()}>
            Log out
          </Button>
        </div>
      </Card>
    </main>
  );
}
