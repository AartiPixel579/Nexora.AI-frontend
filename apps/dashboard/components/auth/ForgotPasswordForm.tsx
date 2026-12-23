"use client";

/**
 * Forgot password (decision 0029): asks for the email; the backend sends a one-time link if
 * the email has an account. The answer is the same either way, so nobody can find out which
 * emails exist.
 */
import Link from "next/link";
import { useState, type FormEvent } from "react";

import { api } from "@/lib/api";
import { errorMessage, unwrap } from "@/lib/errors";

import { Button, Card, FormMessage, TextField } from "../ui";

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      unwrap(await api.POST("/v1/auth/forgot-password", { body: { email: email.trim() } }));
      setSent(true);
    } catch (caught) {
      setError(errorMessage(caught)); // e.g. 429: "Too many requests. Try again later."
    }
    setBusy(false);
  }

  return (
    <Card title="Forgot your password?">
      {sent ? (
        <div className="flex flex-col gap-4 text-sm">
          <FormMessage kind="success">
            If {email.trim()} has an account, we sent it a link to choose a new password. The link
            works once, for 1 hour. Check your spam folder too.
          </FormMessage>
          <Link href="/login" className="text-center font-medium text-indigo-700 hover:underline">
            Back to log in
          </Link>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
          {error ? <FormMessage kind="error">{error}</FormMessage> : null}
          <p className="text-sm text-slate-600">
            Enter your email and we will send you a link to choose a new password.
          </p>
          <TextField
            label="Email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          <Button type="submit" disabled={busy || !email.trim()}>
            {busy ? "Sending…" : "Send link"}
          </Button>
          <Link
            href="/login"
            className="text-center text-sm font-medium text-indigo-700 hover:underline"
          >
            Back to log in
          </Link>
        </form>
      )}
    </Card>
  );
}
