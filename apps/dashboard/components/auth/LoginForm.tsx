"use client";

/** The login form (F02). After logging in, goes to ?next=... or the dashboard home. */
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";

import { Button, Card, FormMessage, TextField } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { ApiError, errorMessage } from "@/lib/errors";
import { safeNextPath } from "@/lib/redirect";

export function LoginForm() {
  const { login } = useAuth();
  const router = useRouter();
  const next = safeNextPath(useSearchParams().get("next"));
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login(email, password);
      router.replace(next);
    } catch (caught) {
      setError(
        caught instanceof ApiError && caught.status === 401
          ? "Wrong email or password."
          : errorMessage(caught),
      );
      setBusy(false);
    }
  }

  return (
    <Card title="Log in">
      <form onSubmit={onSubmit} className="flex flex-col gap-4" noValidate>
        {error ? <FormMessage kind="error">{error}</FormMessage> : null}
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <TextField
          label="Password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <Link
          href="/forgot-password"
          className="-mt-2 self-end text-sm font-medium text-indigo-700 hover:underline"
        >
          Forgot password?
        </Link>
        <Button type="submit" disabled={busy || !email || !password}>
          {busy ? "Logging in…" : "Log in"}
        </Button>
        <p className="text-center text-sm text-slate-600">
          New here?{" "}
          <Link href="/signup" className="font-medium text-indigo-700 hover:underline">
            Create an account
          </Link>
        </p>
      </form>
    </Card>
  );
}
