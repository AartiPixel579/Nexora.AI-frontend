"use client";

/**
 * Choose a new password (decision 0029): the current one, then the new one twice, with the
 * rules as a checklist. Used after an owner/admin set a temporary password and on the
 * profile page.
 */
import { useState, type FormEvent } from "react";

import { useAuth } from "@/lib/auth";
import { ApiError, errorMessage, type FieldErrors } from "@/lib/errors";
import { passwordMeetsRules } from "@/lib/password";

import { PasswordChecklist } from "../PasswordChecklist";
import { Button, FormMessage, TextField } from "../ui";

export function NewPasswordForm({
  currentLabel = "Current password",
  submitLabel = "Change password",
  onDone,
}: {
  currentLabel?: string;
  submitLabel?: string;
  onDone?: () => void;
}) {
  const { changePassword } = useAuth();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [again, setAgain] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const mismatch = again !== "" && again !== next;
  const ready = current !== "" && passwordMeetsRules(next) && again === next;

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setFieldErrors({});
    try {
      await changePassword(current, next);
      setCurrent("");
      setNext("");
      setAgain("");
      onDone?.();
    } catch (caught) {
      if (caught instanceof ApiError && Object.keys(caught.fields).length > 0) {
        setFieldErrors(caught.fields);
      } else {
        setError(errorMessage(caught));
      }
    }
    setBusy(false);
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
      {error ? <FormMessage kind="error">{error}</FormMessage> : null}
      <TextField
        label={currentLabel}
        type="password"
        autoComplete="current-password"
        value={current}
        error={fieldErrors.current_password}
        onChange={(event) => setCurrent(event.target.value)}
      />
      <TextField
        label="New password"
        type="password"
        autoComplete="new-password"
        value={next}
        error={fieldErrors.new_password}
        hint="Not a common password, and not like your name or email."
        onChange={(event) => setNext(event.target.value)}
      />
      <PasswordChecklist password={next} />
      <TextField
        label="New password again"
        type="password"
        autoComplete="new-password"
        value={again}
        error={mismatch ? "The two passwords are not the same." : undefined}
        onChange={(event) => setAgain(event.target.value)}
      />
      <Button type="submit" disabled={busy || !ready}>
        {busy ? "Saving…" : submitLabel}
      </Button>
    </form>
  );
}
