"use client";

/**
 * The company's teammates (B10): role, last login, change role, deactivate, and (decision
 * 0029) set a temporary password and reactivate.
 */
import { useState } from "react";

import type { Role, User } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { formatDate } from "@/lib/format";
import { passwordMeetsRules } from "@/lib/password";
import {
  ROLES,
  canManage,
  canReactivate,
  roleLabel,
  rolesYouCanGive,
  teamError,
  useChangeRole,
  useDeactivate,
  useReactivate,
  useResetPassword,
} from "@/lib/team";
import { useFlash } from "@/lib/use-flash";

import { ConfirmDialog } from "../ConfirmDialog";
import { PasswordChecklist } from "../PasswordChecklist";
import { Button, FormMessage, TextField } from "../ui";

export function TeamList({ users }: { users: User[] }) {
  const { user: me } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useFlash<string>();
  const [leaving, setLeaving] = useState<User | null>(null);
  const [resetting, setResetting] = useState<User | null>(null);
  const [tempPassword, setTempPassword] = useState("");
  const [tempError, setTempError] = useState<string | null>(null);
  const changeRole = useChangeRole();
  const deactivate = useDeactivate();
  const resetPassword = useResetPassword();
  const reactivate = useReactivate();
  const allowed = rolesYouCanGive(me?.role, me?.hidden_features);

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

  async function onResetPassword() {
    if (!resetting) return;
    setError(null);
    setDone(null);
    setTempError(null);
    try {
      await resetPassword.mutateAsync({ id: resetting.id, password: tempPassword });
      setDone(
        `${resetting.name} has a temporary password now. Give it to them yourself; they must choose their own at the next login.`,
      );
      setResetting(null);
      setTempPassword("");
    } catch (caught) {
      if (caught instanceof ApiError && caught.fields.password) {
        setTempError(caught.fields.password);
      } else {
        setError(teamError(caught));
        setResetting(null);
        setTempPassword("");
      }
    }
  }

  async function onReactivate(teammate: User) {
    setError(null);
    setDone(null);
    try {
      await reactivate.mutateAsync(teammate.id);
      setDone(`${teammate.name} can log in again as ${roleLabel(teammate.role)}.`);
    } catch (caught) {
      setError(teamError(caught));
    }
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
              {teammate.is_active && teammate.must_change_password ? (
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
                  Temporary password
                </span>
              ) : null}
              {canReactivate(me, teammate) ? (
                <Button
                  variant="secondary"
                  disabled={reactivate.isPending}
                  onClick={() => void onReactivate(teammate)}
                >
                  Reactivate
                </Button>
              ) : null}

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
                      {/* Their own role stays listed even when it is hidden (decision 0031) */}
                      {ROLES.filter(
                        (item) => allowed.includes(item.role) || item.role === teammate.role,
                      ).map((item) => (
                        <option key={item.role} value={item.role}>
                          {item.label}
                        </option>
                      ))}
                      {/* An old Viewer keeps the role until changed; never offered (0011) */}
                      {ROLES.some((item) => item.role === teammate.role) ? null : (
                        <option value={teammate.role}>{roleLabel(teammate.role)}</option>
                      )}
                    </select>
                  </label>
                  <Button variant="secondary" onClick={() => setResetting(teammate)}>
                    Reset password
                  </Button>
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

      {resetting ? (
        <ConfirmDialog
          title={`Reset the password of ${resetting.name}?`}
          confirmLabel="Set temporary password"
          busy={resetPassword.isPending}
          confirmDisabled={!passwordMeetsRules(tempPassword)}
          extra={
            <div className="flex flex-col gap-2">
              <TextField
                label="Temporary password"
                type="password"
                autoComplete="new-password"
                value={tempPassword}
                error={tempError ?? undefined}
                onChange={(event) => setTempPassword(event.target.value)}
              />
              <PasswordChecklist password={tempPassword} />
            </div>
          }
          onConfirm={() => void onResetPassword()}
          onCancel={() => {
            setResetting(null);
            setTempPassword("");
            setTempError(null);
          }}
        >
          {resetting.name} is logged out everywhere. Give them the temporary password yourself; at
          the next login they must choose their own. (They can also use &quot;Forgot password?&quot;
          on the login page.)
        </ConfirmDialog>
      ) : null}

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
