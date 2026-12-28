"use client";

/**
 * Manage > Roles and permissions (backend decision 0033): the owner decides what each role
 * can do, adds roles of their own (up to 20) and resets the ready-made ones. Owners only.
 */
import { useState, type FormEvent } from "react";

import { RoleEditor } from "@/components/roles/RoleEditor";
import { Button, Card, FormMessage, PageHeader, Spinner, TextField } from "@/components/ui";
import {
  MAX_ROLES,
  roleError,
  useCompanyRoles,
  useCreateRole,
  usePermissionCatalogue,
  type CompanyRole,
} from "@/lib/company-roles";
import { errorMessage } from "@/lib/errors";
import { usePermissions } from "@/lib/roles";
import { useFlash } from "@/lib/use-flash";

export default function RolesPage() {
  const can = usePermissions();
  if (!can("manageRoles")) {
    return <FormMessage kind="error">Only an owner can change roles and permissions.</FormMessage>;
  }
  return <Roles />;
}

function kindLabel(role: CompanyRole): string {
  if (role.kind === "owner") return "Everything";
  if (role.kind === "custom") return "Your role";
  return role.is_default ? "Default" : "Changed";
}

function Roles() {
  const roles = useCompanyRoles();
  const catalogue = usePermissionCatalogue();
  const [selected, setSelected] = useState("admin");
  const [adding, setAdding] = useState(false);
  const [done, setDone] = useFlash<string>();

  const items = roles.data?.items ?? [];
  const current = items.find((role) => role.key === selected) ?? items[0];
  const ownCount = items.filter((role) => role.kind === "custom").length;

  return (
    <>
      <PageHeader
        title="Roles and permissions"
        description="Decide what each role can do. Changes reach teammates at their next sign-in or within 15 minutes."
        actions={
          !adding ? (
            <Button
              disabled={ownCount >= MAX_ROLES}
              title={ownCount >= MAX_ROLES ? `You can add up to ${MAX_ROLES} roles.` : undefined}
              onClick={() => {
                setDone(null);
                setAdding(true);
              }}
            >
              Add role
            </Button>
          ) : null
        }
      />

      {done ? <FormMessage kind="success">{done}</FormMessage> : null}
      {roles.isPending || catalogue.isPending ? <Spinner /> : null}
      {roles.isError ? <FormMessage kind="error">{errorMessage(roles.error)}</FormMessage> : null}
      {catalogue.isError ? (
        <FormMessage kind="error">{errorMessage(catalogue.error)}</FormMessage>
      ) : null}

      {adding ? (
        <AddRoleForm
          roles={items}
          onAdded={(role) => {
            setAdding(false);
            setSelected(role.key);
            setDone(
              `${role.name} was added. Tick what it can do, then give it to teammates on the Team page.`,
            );
          }}
          onCancel={() => setAdding(false)}
        />
      ) : null}

      {current && catalogue.data ? (
        <div className="grid gap-5 lg:grid-cols-[16rem_1fr]">
          <nav aria-label="Roles" className="flex flex-col gap-1.5">
            {items.map((role) => {
              const active = role.key === current.key;
              return (
                <button
                  key={role.key}
                  type="button"
                  aria-current={active ? "true" : undefined}
                  onClick={() => setSelected(role.key)}
                  className={`flex items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-left text-sm transition-colors ${
                    active
                      ? "bg-nx-teal/10 font-semibold text-nx-ink ring-1 ring-nx-teal/40 dark:bg-nx-cyan/10 dark:text-white"
                      : "text-nx-ink hover:bg-nx-page dark:text-[#e6f0f3] dark:hover:bg-white/6"
                  }`}
                >
                  <span className="min-w-0">
                    <span className="block truncate">{role.name}</span>
                    <span className="block text-xs font-normal text-nx-muted dark:text-[#9fc0c8]">
                      {kindLabel(role)} · {role.people} {role.people === 1 ? "person" : "people"}
                    </span>
                  </span>
                </button>
              );
            })}
          </nav>
          <Card title={current.name}>
            <RoleEditor
              key={`${current.key}:${current.permissions.join()}:${current.name}`}
              role={current}
              catalogue={catalogue.data.items}
              onDone={setDone}
              onDeleted={(message) => {
                setSelected("admin");
                setDone(message);
              }}
            />
          </Card>
        </div>
      ) : null}
    </>
  );
}

/** A new role: a name, and the permissions of an existing role to start from (or none). */
function AddRoleForm({
  roles,
  onAdded,
  onCancel,
}: {
  roles: readonly CompanyRole[];
  onAdded: (role: CompanyRole) => void;
  onCancel: () => void;
}) {
  const [name, setName] = useState("");
  const [from, setFrom] = useState("");
  const [error, setError] = useState<string | null>(null);
  const create = useCreateRole();

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    try {
      const permissions = roles.find((role) => role.key === from)?.permissions ?? [];
      onAdded(await create.mutateAsync({ name: name.trim(), permissions }));
    } catch (caught) {
      setError(roleError(caught));
    }
  }

  return (
    <Card title="New role">
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        {error ? <FormMessage kind="error">{error}</FormMessage> : null}
        <TextField
          label="Role name"
          value={name}
          maxLength={50}
          placeholder="e.g. Support lead"
          onChange={(event) => setName(event.target.value)}
        />
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Start from
          <select
            value={from}
            onChange={(event) => setFrom(event.target.value)}
            className="min-h-11 rounded-[10px] border border-nx-field bg-white px-3 py-2 font-normal dark:border-[#2a4b55] dark:bg-nx-navy"
          >
            <option value="">No permissions</option>
            {roles
              .filter((role) => role.kind !== "owner")
              .map((role) => (
                <option key={role.key} value={role.key}>
                  The permissions of {role.name}
                </option>
              ))}
          </select>
        </label>
        <div className="flex gap-2">
          <Button type="submit" disabled={create.isPending || !name.trim()}>
            {create.isPending ? "Adding…" : "Add role"}
          </Button>
          <Button variant="secondary" onClick={onCancel} disabled={create.isPending}>
            Cancel
          </Button>
        </div>
      </form>
    </Card>
  );
}
