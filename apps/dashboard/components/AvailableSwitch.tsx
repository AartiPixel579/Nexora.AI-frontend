"use client";

/**
 * The "Available" switch in the top bar (decision 0035), for owners and Handoff specialists:
 * on, new handed-over chats come to you at once; off, they wait for someone else. The
 * dashboard checks in every 30 seconds while it is open (useHeartbeat).
 */
import { useState } from "react";

import { useAuth } from "@/lib/auth";
import { useHeartbeat, useSetAvailable } from "@/lib/availability";
import { errorMessage } from "@/lib/errors";
import { usePermissions } from "@/lib/roles";

export function AvailableSwitch() {
  const can = usePermissions();
  if (!can("answerHandoffs")) return null;
  return <Switch />;
}

function Switch() {
  const { user } = useAuth();
  const setAvailable = useSetAvailable();
  const [error, setError] = useState<string | null>(null);
  useHeartbeat();
  if (!user) return null;
  const on = user.available;

  async function toggle() {
    setError(null);
    try {
      await setAvailable.mutateAsync(!on);
    } catch (caught) {
      setError(errorMessage(caught));
    }
  }

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        role="switch"
        aria-checked={on}
        aria-label="Available for handed-over chats"
        title={
          on
            ? "New handed-over chats come to you while this page is open"
            : "Switch on to get handed-over chats"
        }
        disabled={setAvailable.isPending}
        onClick={() => void toggle()}
        className={`flex min-h-10 items-center gap-2 rounded-full border px-3 py-1.5 text-[13px] font-semibold transition-colors disabled:opacity-60 ${
          on
            ? "border-emerald-600/40 bg-emerald-50 text-emerald-800 dark:border-emerald-400/40 dark:bg-emerald-400/10 dark:text-emerald-200"
            : "border-nx-field bg-white text-nx-muted dark:border-[#2a4b55] dark:bg-transparent dark:text-[#9fc0c8]"
        }`}
      >
        <span
          aria-hidden="true"
          className={`h-2.5 w-2.5 rounded-full ${on ? "bg-emerald-500" : "bg-slate-400"}`}
        />
        {on ? "Available" : "Away"}
      </button>
      {error ? (
        <span role="alert" className="text-xs text-[#b3261e] dark:text-rose-300">
          {error}
        </span>
      ) : null}
    </div>
  );
}
