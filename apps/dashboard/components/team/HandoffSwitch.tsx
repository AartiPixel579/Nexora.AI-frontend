"use client";

/**
 * The company's own switch for handing chats to a person (backend decision 0035,
 * enabled_features.human_handoff). Every company starts with it off: then the assistant says
 * it does not know, as before, and offers no "Talk to the team". Owners and admins (branding
 * edit) switch it on here, next to the query types it uses. Saving makes a new settings
 * version that is live at once, like every settings change.
 */
import { useState } from "react";

import { errorMessage } from "@/lib/errors";
import { useTenantSettings, useUpdateSettings } from "@/lib/settings";
import { useCanEditSettings } from "@/lib/use-can-edit-settings";

export function HandoffSwitch() {
  const settings = useTenantSettings();
  const update = useUpdateSettings();
  const canEdit = useCanEditSettings();
  const [error, setError] = useState<string | null>(null);

  if (!settings.data) return null;
  const on = settings.data.enabled_features.human_handoff;

  async function toggle() {
    if (!settings.data) return;
    setError(null);
    try {
      await update.mutateAsync({
        expected_version: settings.data.version,
        enabled_features: { ...settings.data.enabled_features, human_handoff: !on },
        change_note: on
          ? "Hand-over to a person switched off"
          : "Hand-over to a person switched on",
      });
    } catch (caught) {
      setError(errorMessage(caught));
    }
  }

  return (
    <div
      className={`flex flex-col gap-2 rounded-[10px] border px-4 py-3 ${
        on
          ? "border-emerald-600/30 bg-emerald-50 dark:border-emerald-400/30 dark:bg-emerald-400/10"
          : "border-amber-500/40 bg-amber-50 dark:border-amber-400/30 dark:bg-amber-400/10"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm">
          <span className="font-semibold">
            {on ? "Hand-over to a person is on." : "Hand-over to a person is off."}
          </span>{" "}
          {on
            ? "When the assistant cannot help, it hands the chat to your team below."
            : "The assistant says it does not know, and visitors cannot ask for your team."}
        </p>
        {canEdit ? (
          <button
            type="button"
            role="switch"
            aria-checked={on}
            aria-label="Hand chats to a person"
            disabled={update.isPending}
            onClick={() => void toggle()}
            className={`relative h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-60 ${
              on ? "bg-emerald-600" : "bg-slate-400"
            }`}
          >
            <span
              aria-hidden="true"
              className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${
                on ? "left-6" : "left-1"
              }`}
            />
          </button>
        ) : null}
      </div>
      {!canEdit && !on ? (
        <p className="text-xs text-nx-muted">An owner or admin can switch it on.</p>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm text-[#b3261e] dark:text-rose-300">
          {error}
        </p>
      ) : null}
    </div>
  );
}
