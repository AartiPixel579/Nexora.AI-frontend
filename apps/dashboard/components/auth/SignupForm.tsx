"use client";

/** The sign-up form (F02): creates the company and its owner, then starts onboarding. */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import { PasswordChecklist } from "@/components/PasswordChecklist";
import { Button, Card, FormMessage, TextField } from "@/components/ui";
import { useAuth, type RegisterInput } from "@/lib/auth";
import { ApiError, errorMessage, type FieldErrors } from "@/lib/errors";
import { passwordMeetsRules } from "@/lib/password";

const EMPTY: RegisterInput = { company_name: "", name: "", email: "", password: "" };

export function SignupForm() {
  const { register } = useAuth();
  const router = useRouter();
  const [form, setForm] = useState<RegisterInput>(EMPTY);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function update(field: keyof RegisterInput, value: string) {
    setForm((current) => ({ ...current, [field]: value }));
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    setFieldErrors({});
    try {
      await register(form);
      router.replace("/onboarding"); // first-time setup: branding and languages
    } catch (caught) {
      if (caught instanceof ApiError && Object.keys(caught.fields).length > 0) {
        setFieldErrors(caught.fields);
      } else {
        setError(errorMessage(caught));
      }
      setBusy(false);
    }
  }

  const complete =
    Object.values(form).every((value) => value.trim() !== "") && passwordMeetsRules(form.password);

  return (
    <Card title="Create your company account">
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        {error ? <FormMessage kind="error">{error}</FormMessage> : null}
        <TextField
          label="Company name"
          autoComplete="organization"
          required
          value={form.company_name}
          error={fieldErrors.company_name}
          onChange={(event) => update("company_name", event.target.value)}
        />
        <TextField
          label="Your name"
          autoComplete="name"
          required
          value={form.name}
          error={fieldErrors.name}
          onChange={(event) => update("name", event.target.value)}
        />
        <TextField
          label="Work email"
          type="email"
          autoComplete="email"
          required
          value={form.email}
          error={fieldErrors.email}
          onChange={(event) => update("email", event.target.value)}
        />
        <TextField
          label="Password"
          type="password"
          autoComplete="new-password"
          required
          minLength={8}
          value={form.password}
          error={fieldErrors.password}
          hint="Not a common password, and not like your name or email."
          onChange={(event) => update("password", event.target.value)}
        />
        <PasswordChecklist password={form.password} />
        <Button type="submit" disabled={busy || !complete}>
          {busy ? "Creating account…" : "Create account"}
        </Button>
        <p className="text-center text-sm text-slate-600">
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-indigo-700 hover:underline">
            Log in
          </Link>
        </p>
      </form>
    </Card>
  );
}
