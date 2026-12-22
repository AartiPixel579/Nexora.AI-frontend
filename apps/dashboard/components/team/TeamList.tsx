"use client";

/** The company's teammates (B10): role, last login, change role, deactivate. */
import { useState } from "react";

import type { Role, User } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import {
  ROLES,
  canManage,
  roleLabel,
  rolesYouCanGive,
  teamError,
  useChangeRole,
  useDeactivate,
} from "@/lib/team";
import { useFlash } from "@/lib/use-flash";

import { ConfirmDialog } from "../ConfirmDialog";
import { Button, FormMessage } from "../ui";

export function TeamList({ users }: { users: User[] }) {
  const { user: me } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useFlash<string>();
  const [leaving, setLeaving] = useState<User | null>(null);
  const changeRole = useChangeRole();
  const deactivate = useDeactivate();
  const allowed = rolesYouCanGive(me?.role);

  async function onRoleChange(teammate: User, role: Role) {
    setError(null);
    setDone(null);
    try {
      await changeRole.mutateAsync({ id: teammate.id, role });
      setDone(`${teammate.name} is now ${roleLabel(role)}.`);
    } catch (caught) {
      setError(teamError(caught));
    }
  }

  async function onDeactivate() {
    if (!leaving) return;
    setError(null);
    setDone(null);
    try {
      await deactivate.mutateAsync(leaving.id);
      setDone(`${leaving.name} can no longer log in.`);
    } catch (caught) {
      setError(teamError(caught));
    }
    setLeaving(null);
  }

  if (users.length === 0) {
    return <p className="text-sm text-slate-600">No teammates to show.</p>;
  }

  return (
    <div className="flex flex-col gap-3">
      {error ? <FormMessage kind="error">{error}</FormMessage> : null}
      {done ? <FormMessage kind="success">{done}</FormMessage> : null}
      <ul className="flex flex-col divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
        {users.map((teammate) => {
          const isMe = me?.id === teammate.id;
          const manageable = canManage(me, teammate);
          return (
            <li
              key={teammate.id}
              aria-label={teammate.name}
              className={`flex flex-wrap items-center gap-3 p-4 ${
                teammate.is_active ? "" : "bg-slate-50 text-slate-500"
              }`}
            >
              <div className="min-w-0 flex-1">
                <p className="font-medium">
                  {teammate.name}
                  {isMe ? <span className="ml-2 text-xs text-slate-500">(you)</span> : null}
                </p>
                <p className="text-sm text-slate-600">{teammate.email}</p>
                <p className="text-xs text-slate-500">
                  Last login:{" "}
                  {teammate.last_login_at ? formatDate(teammate.last_login_at) : "never"}
                </p>
              </div>

              {teammate.is_active ? null : (
                <span className="rounded-full bg-slate-200 px-2 py-0.5 text-xs font-medium text-slate-700">
                  Deactivated
                </span>
              )}

              {manageable ? (
                <>
                  <label className="flex items-center gap-2 text-sm">
                    <span className="sr-only">Role of {teammate.name}</span>
                    <select
                      value={teammate.role}
                      disabled={changeRole.isPending}
                      onChange={(event) => void onRoleChange(teammate, event.target.value as Role)}
                      className="rounded-md border border-slate-300 px-2 py-1.5 text-sm"
                    >
                      {ROLES.filter((item) => allowed.includes(item.role)).map((item) => (
                        <option key={item.role} value={item.role}>
                          {item.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <Button variant="secondary" onClick={() => setLeaving(teammate)}>
                    Deactivate
                  </Button>
                </>
              ) : (
                <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-800">
                  {roleLabel(teammate.role)}
                </span>
              )}
            </li>
          );
        })}
      </ul>

      {leaving ? (
        <ConfirmDialog
          title={`Deactivate ${leaving.name}?`}
          confirmLabel="Deactivate"
          danger
          busy={deactivate.isPending}
          onConfirm={() => void onDeactivate()}
          onCancel={() => setLeaving(null)}
        >
          {leaving.name} will be logged out everywhere and can no longer log in. Their past work
          stays in the activity log.
        </ConfirmDialog>
      ) : null}
    </div>
  );
}
