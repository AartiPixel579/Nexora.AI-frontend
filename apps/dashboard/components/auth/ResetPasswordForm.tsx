"use client";

/** Choose a new password with the link from the email (decision 0029). */
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";

import { api } from "@/lib/api";
import { ApiError, errorMessage, unwrap, type FieldErrors } from "@/lib/errors";
import { passwordMeetsRules } from "@/lib/password";

import { PasswordChecklist } from "../PasswordChecklist";
import { Button, Card, FormMessage, TextField } from "../ui";

export function ResetPasswordForm() {
  const params = useSearchParams();
  const uid = params?.get("uid") ?? "";
  const token = params?.get("token") ?? "";
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const mismatch = again !== "" && again !== password;
  const ready = passwordMeetsRules(password) && again === password;

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setFieldErrors({});
    try {
      const result = await api.POST("/v1/auth/reset-password", {
        body: { uid, token, new_password: password },
      });
      if (!result.response.ok) unwrap(result); // 204: no body
      setDone(true);
    } catch (caught) {
      if (caught instanceof ApiError && caught.fields.token) {
        setError(caught.fields.token);
      } else if (caught instanceof ApiError && Object.keys(caught.fields).length > 0) {
        setFieldErrors(caught.fields);
      } else {
        setError(errorMessage(caught));
      }
    }
    setBusy(false);
  }

  if (!uid || !token) {
    return (
      <Card title="Choose a new password">
        <div className="flex flex-col gap-4 text-sm">
          <FormMessage kind="error">This link is not complete. Ask for a new one.</FormMessage>
          <Link
            href="/forgot-password"
            className="text-center font-medium text-indigo-700 hover:underline"
          >
            Ask for a new link
          </Link>
        </div>
      </Card>
    );
  }

  return (
    <Card title="Choose a new password">
      {done ? (
        <div className="flex flex-col gap-4 text-sm">
          <FormMessage kind="success">
            Your password was changed. You were logged out everywhere; log in with the new one.
          </FormMessage>
          <Link href="/login" className="text-center font-medium text-indigo-700 hover:underline">
            Log in
          </Link>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
          {error ? (
            <FormMessage kind="error">
              {error}{" "}
              <Link href="/forgot-password" className="font-medium underline">
                Ask for a new link
              </Link>
            </FormMessage>
          ) : null}
          <TextField
            label="New password"
            type="password"
            autoComplete="new-password"
            value={password}
            error={fieldErrors.new_password}
            hint="Not a common password, and not like your name or email."
            onChange={(event) => setPassword(event.target.value)}
          />
          <PasswordChecklist password={password} />
          <TextField
            label="New password again"
            type="password"
            autoComplete="new-password"
            value={again}
            error={mismatch ? "The two passwords are not the same." : undefined}
            onChange={(event) => setAgain(event.target.value)}
          />
          <Button type="submit" disabled={busy || !ready}>
            {busy ? "Saving…" : "Save new password"}
          </Button>
        </form>
      )}
    </Card>
  );
}
