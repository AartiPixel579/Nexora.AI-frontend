"use client";

/**
 * Add a teammate (B10): name, email, role and a first password. That password is temporary:
 * the teammate must choose their own at the first login (decision 0029).
 */
import { useState, type FormEvent } from "react";

import { useAuth } from "@/lib/auth";
import { useCompanyRoles } from "@/lib/company-roles";
import { ApiError, type FieldErrors } from "@/lib/errors";
import { passwordMeetsRules } from "@/lib/password";
import { roleChoices, teamError, useAddTeammate } from "@/lib/team";

import { PasswordChecklist } from "../PasswordChecklist";
import { Button, FormMessage, TextField } from "../ui";

type Props = {
  onAdded: (name: string) => void;
  onCancel: () => void;
};

export function AddTeammateForm({ onAdded, onCancel }: Props) {
  const { user } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("knowledge_editor");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const add = useAddTeammate();
  const companyRoles = useCompanyRoles();
  const choices = roleChoices(user?.role, user?.hidden_features, companyRoles.data?.items);

  const ready = name.trim() && email.trim() && passwordMeetsRules(password);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setFieldErrors({});
    try {
      const added = await add.mutateAsync({
        name: name.trim(),
        email: email.trim(),
        choice: role,
        password,
      });
      onAdded(added.name);
    } catch (caught) {
      if (caught instanceof ApiError && Object.keys(caught.fields).length > 0) {
        setFieldErrors(caught.fields);
      } else {
        setError(teamError(caught));
      }
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      {error ? <FormMessage kind="error">{error}</FormMessage> : null}
      <TextField
        label="Name"
        value={name}
        maxLength={200}
        autoComplete="off"
        error={fieldErrors.name}
        onChange={(event) => setName(event.target.value)}
      />
      <TextField
        label="Email"
        type="email"
        value={email}
        autoComplete="off"
        error={fieldErrors.email}
        onChange={(event) => setEmail(event.target.value)}
      />
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-sm font-medium text-slate-700">Role</legend>
        {choices.map((item) => (
          <label key={item.value} className="flex items-start gap-2 text-sm">
            <input
              type="radio"
              name="teammate-role"
              value={item.value}
              checked={role === item.value}
              onChange={() => setRole(item.value)}
              className="mt-1"
            />
            <span>
              <span className="font-medium">{item.label}</span>
              <span className="block text-slate-600">{item.can}</span>
            </span>
          </label>
        ))}
        {fieldErrors.role || fieldErrors.role_id ? (
          <p className="text-sm text-red-700">{fieldErrors.role ?? fieldErrors.role_id}</p>
        ) : null}
      </fieldset>
      <TextField
        label="First password"
        type="password"
        value={password}
        autoComplete="new-password"
        hint="A temporary password: give it to your teammate yourself. At their first login they must choose their own."
        error={fieldErrors.password}
        onChange={(event) => setPassword(event.target.value)}
      />
      <PasswordChecklist password={password} />
      <div className="flex gap-2">
        <Button type="submit" disabled={add.isPending || !ready}>
          {add.isPending ? "Adding…" : "Add teammate"}
        </Button>
        <Button variant="secondary" onClick={onCancel} disabled={add.isPending}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
