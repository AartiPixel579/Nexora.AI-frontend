"use client";

/** Profile (decision 0029): who you are, your name, your password. Every role. */
import { useState, type FormEvent } from "react";

import { NewPasswordForm } from "@/components/auth/NewPasswordForm";
import { Button, Card, FormMessage, TextField } from "@/components/ui";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { ApiError, errorMessage, unwrap } from "@/lib/errors";
import { roleLabel } from "@/lib/team";
import { useFlash } from "@/lib/use-flash";

export default function ProfilePage() {
  const { user, updateUser } = useAuth();
  const [name, setName] = useState(user?.name ?? "");
  const [nameError, setNameError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useFlash<string>();
  if (!user) return null;

  async function saveName(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setNameError(null);
    try {
      const me = unwrap(await api.PATCH("/v1/auth/me", { body: { name: name.trim() } }));
      updateUser(me);
      setSaved("Your name was saved.");
    } catch (caught) {
      setNameError(
        caught instanceof ApiError && caught.fields.name
          ? caught.fields.name
          : errorMessage(caught),
      );
    }
    setBusy(false);
  }

  return (
    <>
      <h1 className="text-2xl font-semibold">Profile</h1>
      {saved ? <FormMessage kind="success">{saved}</FormMessage> : null}

      <Card title="You">
        <dl className="grid grid-cols-[8rem_1fr] gap-x-3 gap-y-2 text-sm">
          <dt className="font-medium text-slate-700">Email</dt>
          <dd>{user.email}</dd>
          <dt className="font-medium text-slate-700">Role</dt>
          <dd>{roleLabel(user.role)}</dd>
          <dt className="font-medium text-slate-700">Company</dt>
          <dd>{user.tenant.name}</dd>
        </dl>
        <p className="mt-3 text-xs text-slate-500">
          Your role is changed by an owner or admin on the Team page.
        </p>
      </Card>

      <Card title="Your name">
        <form onSubmit={saveName} className="flex flex-col gap-4" noValidate>
          <TextField
            label="Name"
            value={name}
            maxLength={200}
            autoComplete="name"
            error={nameError ?? undefined}
            onChange={(event) => setName(event.target.value)}
          />
          <div>
            <Button type="submit" disabled={busy || !name.trim() || name.trim() === user.name}>
              {busy ? "Saving…" : "Save name"}
            </Button>
          </div>
        </form>
      </Card>

      <Card title="Change password">
        <p className="mb-4 text-sm text-slate-600">
          After the change you stay logged in here; every other browser or device is logged out.
        </p>
        <NewPasswordForm onDone={() => setSaved("Your password was changed.")} />
      </Card>
    </>
  );
}
