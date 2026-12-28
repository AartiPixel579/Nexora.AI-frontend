"use client";

/**
 * One role's permissions as tick boxes, grouped as the backend groups them (decision 0033).
 * Ticking a permission also ticks what it needs; unticking one unticks what needs it.
 * Ready-made roles keep their name and can go back to their defaults; roles the owner made
 * can be renamed and deleted once nobody has them.
 */
import { useState } from "react";

import {
  groupPermissions,
  roleError,
  samePermissions,
  togglePermission,
  useDeleteRole,
  useUpdateRole,
  type CompanyRole,
  type PermissionInfo,
} from "@/lib/company-roles";

import { ConfirmDialog } from "../ConfirmDialog";
import { Button, FormMessage, TextField } from "../ui";

type Props = {
  role: CompanyRole;
  catalogue: readonly PermissionInfo[];
  onDone: (message: string) => void;
  onDeleted: (message: string) => void;
};

export function RoleEditor({ role, catalogue, onDone, onDeleted }: Props) {
  const [name, setName] = useState(role.name);
  const [ticked, setTicked] = useState<string[]>(role.permissions);
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<"reset" | "delete" | null>(null);
  const update = useUpdateRole();
  const remove = useDeleteRole();

  if (role.kind === "owner") {
    return (
      <p className="text-sm text-nx-muted dark:text-[#9fc0c8]">
        Owners can do everything. Only owners manage roles and other owners, website reading and
        sources in the chat. This role cannot be changed.
      </p>
    );
  }

  const custom = role.kind === "custom";
  const byKey = new Map(catalogue.map((item) => [item.key, item]));
  const changedName = custom && name.trim() !== role.name;
  const changedPermissions = !samePermissions(ticked, role.permissions);
  const busy = update.isPending || remove.isPending;

  async function onSave() {
    setError(null);
    try {
      await update.mutateAsync({
        key: role.key,
        ...(changedName ? { name: name.trim() } : {}),
        ...(changedPermissions ? { permissions: ticked } : {}),
      });
      onDone(
        `${changedName ? name.trim() : role.name} is saved. Teammates get it at their next sign-in or within 15 minutes.`,
      );
    } catch (caught) {
      setError(roleError(caught));
    }
  }

  async function onConfirm() {
    const action = confirm;
    setConfirm(null);
    setError(null);
    try {
      await remove.mutateAsync(role.key);
      if (action === "delete") onDeleted(`${role.name} was deleted.`);
      else onDone(`${role.name} is back to its default permissions.`);
    } catch (caught) {
      setError(roleError(caught));
    }
  }

  return (
    <div className="flex flex-col gap-5">
      {error ? <FormMessage kind="error">{error}</FormMessage> : null}

      {custom ? (
        <TextField
          label="Role name"
          value={name}
          maxLength={50}
          onChange={(event) => setName(event.target.value)}
        />
      ) : null}

      {groupPermissions(catalogue).map(({ group, items }) => (
        <fieldset key={group} className="flex flex-col gap-2">
          <legend className="mb-1 text-xs font-semibold tracking-wide text-nx-muted uppercase dark:text-[#9fc0c8]">
            {group}
          </legend>
          {items.map((item) => (
            <div key={item.key} className="flex items-start gap-2.5 text-sm">
              <input
                id={`perm-${item.key}`}
                type="checkbox"
                className="mt-1 accent-nx-teal"
                checked={ticked.includes(item.key)}
                disabled={busy}
                aria-describedby={item.needs.length > 0 ? `needs-${item.key}` : undefined}
                onChange={() => setTicked(togglePermission(ticked, item.key, catalogue))}
              />
              <div>
                <label htmlFor={`perm-${item.key}`}>{item.label}</label>
                {item.needs.length > 0 ? (
                  <p id={`needs-${item.key}`} className="text-xs text-nx-muted dark:text-[#9fc0c8]">
                    Also needs:{" "}
                    {item.needs.map((need) => byKey.get(need)?.label ?? need).join(", ")}
                  </p>
                ) : null}
              </div>
            </div>
          ))}
        </fieldset>
      ))}

      <div className="flex flex-wrap items-center gap-2 border-t border-nx-field pt-4 dark:border-[#2a4b55]">
        <Button
          onClick={() => void onSave()}
          disabled={busy || (!changedName && !changedPermissions) || !name.trim()}
        >
          {update.isPending ? "Saving…" : "Save changes"}
        </Button>
        {changedName || changedPermissions ? (
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() => {
              setName(role.name);
              setTicked(role.permissions);
            }}
          >
            Undo
          </Button>
        ) : null}
        <span className="grow" />
        {!custom && !role.is_default ? (
          <Button variant="secondary" disabled={busy} onClick={() => setConfirm("reset")}>
            Reset to defaults
          </Button>
        ) : null}
        {custom ? (
          <Button
            variant="secondary"
            disabled={busy || role.people > 0}
            title={role.people > 0 ? "Give these teammates another role first." : undefined}
            onClick={() => setConfirm("delete")}
          >
            Delete role
          </Button>
        ) : null}
      </div>
      {custom && role.people > 0 ? (
        <p className="text-xs text-nx-muted dark:text-[#9fc0c8]">
          To delete this role, first give its {role.people} teammate{role.people === 1 ? "" : "s"}{" "}
          another role on the Team page.
        </p>
      ) : null}

      {confirm ? (
        <ConfirmDialog
          title={confirm === "delete" ? `Delete ${role.name}?` : `Reset ${role.name}?`}
          confirmLabel={confirm === "delete" ? "Delete role" : "Reset to defaults"}
          danger={confirm === "delete"}
          busy={remove.isPending}
          onConfirm={() => void onConfirm()}
          onCancel={() => setConfirm(null)}
        >
          {confirm === "delete"
            ? "Nobody has this role. It is removed for good."
            : `Everyone with ${role.name} gets the permissions it had at the start.`}
        </ConfirmDialog>
      ) : null}
    </div>
  );
}
