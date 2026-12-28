"use client";

/**
 * The company's teammates (B10) as a table, as in the mockup (decision 0014): person, role,
 * query types (0035), status, and every action in the row's ⋯ menu: change role, reset
 * password (0029), deactivate or reactivate. Deactivating keeps the person's history.
 */
import { useState } from "react";

import type { Role, User } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { ApiError } from "@/lib/errors";
import { formatDate } from "@/lib/format";
import { passwordMeetsRules } from "@/lib/password";
import { useCompanyRoles } from "@/lib/company-roles";
import {
  canManage,
  canReactivate,
  choiceOf,
  roleChoices,
  roleLabel,
  teamError,
  userRoleLabel,
  useChangeRole,
  useDeactivate,
  useReactivate,
  useResetPassword,
} from "@/lib/team";
import { useFlash } from "@/lib/use-flash";

import { useQueryTypes } from "@/lib/query-types";
import { usePermissions } from "@/lib/roles";

import { ConfirmDialog } from "../ConfirmDialog";
import { PasswordChecklist } from "../PasswordChecklist";
import { MenuItem, RowMenu } from "../RowMenu";
import { FormMessage, TextField } from "../ui";

const CELL = "px-4 py-3 align-middle";
const PILL = "rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap";

export function TeamList({ users }: { users: User[] }) {
  const { user: me } = useAuth();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useFlash<string>();
  const [leaving, setLeaving] = useState<User | null>(null);
  const [changing, setChanging] = useState<User | null>(null);
  const [newRole, setNewRole] = useState("");
  const [resetting, setResetting] = useState<User | null>(null);
  const [tempPassword, setTempPassword] = useState("");
  const [tempError, setTempError] = useState<string | null>(null);
  const changeRole = useChangeRole();
  const deactivate = useDeactivate();
  const resetPassword = useResetPassword();
  const reactivate = useReactivate();
  const companyRoles = useCompanyRoles();
  const choices = roleChoices(me?.role, me?.hidden_features, companyRoles.data?.items);
  /** The label of a choice, for the messages */
  const choiceLabel = (value: string) =>
    choices.find((item) => item.value === value)?.label ?? roleLabel(value as Role);
  const can = usePermissions();
  const queryTypes = useQueryTypes(can("manageQueryTypes"));
  /** "Technical, Pricing" for each specialist (decision 0035) */
  function typesOf(teammate: User): string {
    const names = (queryTypes.data ?? [])
      .filter((type) => type.specialists.some((person) => person.id === teammate.id))
      .map((type) => type.name);
    return names.length > 0 ? names.join(", ") : "—";
  }

  async function onRoleChange() {
    if (!changing || !newRole) return;
    const teammate = changing;
    setError(null);
    setDone(null);
    try {
      await changeRole.mutateAsync({ id: teammate.id, choice: newRole });
      setDone(`${teammate.name} is now ${choiceLabel(newRole)}.`);
    } catch (caught) {
      setError(teamError(caught));
    }
    setChanging(null);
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
      setDone(`${teammate.name} can log in again as ${userRoleLabel(teammate)}.`);
    } catch (caught) {
      setError(teamError(caught));
    }
  }

  if (users.length === 0) {
    return <p className="text-sm text-nx-muted">No teammates to show.</p>;
  }

  return (
    <div className="flex flex-col gap-3">
      {error ? <FormMessage kind="error">{error}</FormMessage> : null}
      {done ? <FormMessage kind="success">{done}</FormMessage> : null}
      <div className="rounded-2xl border border-nx-line bg-white max-lg:overflow-x-auto dark:border-nx-line-dark dark:bg-nx-card-dark">
        <table className="w-full text-left text-sm max-lg:min-w-[680px]">
          <thead className="bg-nx-page text-xs font-semibold tracking-wide text-nx-muted uppercase dark:bg-[#0d222a] dark:text-[#9fc0c8] [&>tr>th:first-child]:rounded-tl-2xl [&>tr>th:last-child]:rounded-tr-2xl">
            <tr>
              <th scope="col" className="px-4 py-3">
                Person
              </th>
              <th scope="col" className="px-4 py-3">
                Role
              </th>
              <th scope="col" className="px-4 py-3">
                Query types
              </th>
              <th scope="col" className="px-4 py-3">
                Status
              </th>
              <th scope="col" className="px-4 py-3 text-right">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-nx-line dark:divide-nx-line-dark">
            {users.map((teammate) => {
              const isMe = me?.id === teammate.id;
              const manageable = canManage(me, teammate);
              return (
                <tr
                  key={teammate.id}
                  aria-label={teammate.name}
                  className={teammate.is_active ? "" : "text-nx-muted dark:text-[#7fa4ae]"}
                >
                  <td className={CELL}>
                    <span className="block font-semibold text-nx-ink dark:text-white">
                      {teammate.name}
                      {isMe ? (
                        <span className="ml-2 text-xs font-normal text-nx-muted">(you)</span>
                      ) : null}
                    </span>
                    <span className="block text-xs text-nx-muted dark:text-[#9fc0c8]">
                      {teammate.email}
                    </span>
                    <span className="block text-xs text-nx-muted dark:text-[#9fc0c8]">
                      Last login:{" "}
                      {teammate.last_login_at ? formatDate(teammate.last_login_at) : "never"}
                    </span>
                  </td>
                  <td className={`${CELL} whitespace-nowrap`}>{userRoleLabel(teammate)}</td>
                  <td className={CELL}>{typesOf(teammate)}</td>
                  <td className={CELL}>
                    {!teammate.is_active ? (
                      <span className={`${PILL} bg-slate-200 text-slate-700`}>Deactivated</span>
                    ) : teammate.must_change_password ? (
                      <span className={`${PILL} bg-amber-100 text-amber-800`}>
                        Temporary password
                      </span>
                    ) : (
                      <span className={`${PILL} bg-green-100 text-green-800`}>Active</span>
                    )}
                  </td>
                  <td className={`${CELL} text-right`}>
                    <div className="flex justify-end">
                      <RowMenu name={teammate.name}>
                        {manageable ? (
                          <MenuItem
                            onClick={() => {
                              setNewRole(choiceOf(teammate));
                              setChanging(teammate);
                            }}
                          >
                            Change role
                          </MenuItem>
                        ) : null}
                        {manageable ? (
                          <MenuItem onClick={() => setResetting(teammate)}>Reset password</MenuItem>
                        ) : null}
                        {canReactivate(me, teammate) ? (
                          <MenuItem
                            disabled={reactivate.isPending}
                            onClick={() => void onReactivate(teammate)}
                          >
                            Reactivate
                          </MenuItem>
                        ) : null}
                        {manageable ? (
                          <MenuItem danger onClick={() => setLeaving(teammate)}>
                            Deactivate
                          </MenuItem>
                        ) : null}
                      </RowMenu>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {changing ? (
        <ConfirmDialog
          title={`Change the role of ${changing.name}?`}
          confirmLabel="Save role"
          busy={changeRole.isPending}
          confirmDisabled={!newRole || newRole === choiceOf(changing)}
          extra={
            <label className="flex flex-col gap-1.5 text-sm font-semibold">
              Role of {changing.name}
              <select
                value={newRole}
                onChange={(event) => setNewRole(event.target.value)}
                className="min-h-11 rounded-[10px] border border-nx-field bg-white px-3 py-2 font-normal dark:border-[#2a4b55] dark:bg-nx-navy"
              >
                {choices.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
                {/* Their own role stays listed even when it is hidden (decision 0031) or no
                    longer offered, like an old Viewer (0011) */}
                {choices.some((item) => item.value === choiceOf(changing)) ? null : (
                  <option value={choiceOf(changing)}>{userRoleLabel(changing)}</option>
                )}
              </select>
            </label>
          }
          onConfirm={() => void onRoleChange()}
          onCancel={() => setChanging(null)}
        >
          {choices.find((item) => item.value === newRole)?.can ?? ""}
        </ConfirmDialog>
      ) : null}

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
