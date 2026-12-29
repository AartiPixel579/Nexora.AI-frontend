"use client";

/**
 * Team > Query types (decision 0035): the kinds of questions the assistant hands over to a
 * person, and who answers each. The assistant sorts by name, description and example, so
 * these words matter. Owners and admins manage them; specialists are owners and Handoff
 * specialists. "General" catches everything else and cannot be deleted.
 */
import { useState, type FormEvent } from "react";

import type { QueryType } from "@/lib/api";
import { ApiError } from "@/lib/errors";
import {
  MAX_QUERY_TYPES,
  queryTypeError,
  sortTypes,
  specialistState,
  useCreateQueryType,
  useDeleteQueryType,
  useQueryTypes,
  useSpecialistChoices,
  type SpecialistChoice,
  useUpdateQueryType,
  type QueryTypeInput,
} from "@/lib/query-types";
import { useFlash } from "@/lib/use-flash";

import { ConfirmDialog } from "../ConfirmDialog";
import { Button, Card, FormMessage, Spinner, TextField } from "../ui";

export function QueryTypes() {
  const types = useQueryTypes();
  const remove = useDeleteQueryType();
  const [editing, setEditing] = useState<QueryType | "new" | null>(null);
  // Who can be chosen: loaded only when a form is open
  const choices = useSpecialistChoices(editing !== null);
  const [deleting, setDeleting] = useState<QueryType | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useFlash<string>();

  const list = types.data ? sortTypes(types.data) : [];
  const full = list.length >= MAX_QUERY_TYPES;

  async function onDelete() {
    if (!deleting) return;
    setError(null);
    try {
      await remove.mutateAsync(deleting.id);
      setDone(`"${deleting.name}" was deleted. Its open chats moved to General.`);
    } catch (caught) {
      setError(queryTypeError(caught));
    } finally {
      setDeleting(null);
    }
  }

  return (
    <Card title="Query types">
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <p className="max-w-2xl text-sm text-slate-600 dark:text-[#9fc0c8]">
            When the assistant cannot help, it hands the chat to a person. It picks the type whose
            description fits best and gives the chat at once to one of its specialists who is
            available. If nobody is, the chat waits until someone takes it.
          </p>
          {editing === null ? (
            <Button
              className="shrink-0"
              disabled={full || !types.data}
              title={full ? `At most ${MAX_QUERY_TYPES} query types` : undefined}
              onClick={() => {
                setDone(null);
                setEditing("new");
              }}
            >
              Add query type
            </Button>
          ) : null}
        </div>

        {full ? (
          <p className="text-sm text-nx-muted">{`You have ${MAX_QUERY_TYPES} query types, the most a company can have.`}</p>
        ) : null}
        {done ? <FormMessage kind="success">{done}</FormMessage> : null}
        {error ? <FormMessage kind="error">{error}</FormMessage> : null}

        {editing !== null ? (
          <QueryTypeForm
            type={editing === "new" ? null : editing}
            choices={choices.data ?? []}
            onSaved={(name) => {
              setEditing(null);
              setDone(`"${name}" was saved.`);
            }}
            onCancel={() => setEditing(null)}
          />
        ) : null}

        {types.isPending ? <Spinner /> : null}
        {types.isError ? (
          <FormMessage kind="error">{queryTypeError(types.error)}</FormMessage>
        ) : null}

        <ul className="flex flex-col divide-y divide-nx-line dark:divide-nx-line-dark">
          {list.map((type) => (
            <li key={type.id} aria-label={type.name} className="flex flex-col gap-2 py-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold">{type.name}</span>
                {type.is_general ? (
                  <span className="rounded-full bg-nx-page px-2 py-0.5 text-xs text-nx-muted dark:bg-white/6">
                    for everything else
                  </span>
                ) : null}
                <span className="text-xs text-nx-muted">
                  {type.open_tickets === 1 ? "1 open chat" : `${type.open_tickets} open chats`}
                </span>
                <span className="ml-auto flex gap-2">
                  <Button
                    variant="secondary"
                    onClick={() => {
                      setDone(null);
                      setEditing(type);
                    }}
                  >
                    Edit
                  </Button>
                  {!type.is_general ? (
                    <Button variant="secondary" onClick={() => setDeleting(type)}>
                      Delete
                    </Button>
                  ) : null}
                </span>
              </div>
              <p className="text-sm text-slate-600 dark:text-[#9fc0c8]">{type.description}</p>
              {type.example ? (
                <p className="text-sm text-nx-muted italic">e.g. “{type.example}”</p>
              ) : null}
              <Specialists type={type} />
            </li>
          ))}
        </ul>
      </div>

      {deleting ? (
        <ConfirmDialog
          title={`Delete "${deleting.name}"?`}
          confirmLabel="Delete"
          danger
          busy={remove.isPending}
          onConfirm={() => void onDelete()}
          onCancel={() => setDeleting(null)}
        >
          Its open chats move to General, and the assistant stops using this type.
        </ConfirmDialog>
      ) : null}
    </Card>
  );
}

function Specialists({ type }: { type: QueryType }) {
  if (type.specialists.length === 0) {
    return (
      <p className="text-sm text-nx-muted">
        {type.is_general
          ? "No specialists: the owners answer these chats."
          : "No specialists yet: its chats will wait until someone takes them."}
      </p>
    );
  }
  return (
    <ul aria-label={`Specialists of ${type.name}`} className="flex flex-wrap gap-2">
      {type.specialists.map((person) => {
        const state = specialistState(person);
        return (
          <li
            key={person.id}
            aria-label={`${person.name}, ${state}`}
            className="flex items-center gap-1.5 rounded-full border border-nx-field px-2.5 py-1 text-[13px] dark:border-[#2a4b55]"
          >
            <span
              aria-hidden="true"
              className={`h-2 w-2 rounded-full ${
                state === "available"
                  ? "bg-emerald-500"
                  : person.available
                    ? "bg-amber-400"
                    : "bg-slate-400"
              }`}
            />
            {person.name}
          </li>
        );
      })}
    </ul>
  );
}

function QueryTypeForm({
  type,
  choices,
  onSaved,
  onCancel,
}: {
  type: QueryType | null;
  choices: SpecialistChoice[];
  onSaved: (name: string) => void;
  onCancel: () => void;
}) {
  const create = useCreateQueryType();
  const update = useUpdateQueryType();
  const [values, setValues] = useState<QueryTypeInput>({
    name: type?.name ?? "",
    description: type?.description ?? "",
    example: type?.example ?? "",
    specialist_ids: type?.specialists.map((person) => person.id) ?? [],
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const busy = create.isPending || update.isPending;

  // Specialists already chosen stay listed (e.g. their role lost the permission since):
  // the owner can untick them
  const people: { id: string; name: string; role_name: string }[] = [
    ...choices,
    ...(type?.specialists ?? [])
      .filter((person) => !choices.some((user) => user.id === person.id))
      .map((person) => ({ id: person.id, name: person.name, role_name: "No longer allowed" })),
  ];

  function toggle(id: string) {
    setValues((now) => ({
      ...now,
      specialist_ids: now.specialist_ids.includes(id)
        ? now.specialist_ids.filter((item) => item !== id)
        : [...now.specialist_ids, id],
    }));
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const found: Record<string, string> = {};
    if (!values.name.trim()) found.name = "Give the type a name.";
    if (!values.description.trim()) found.description = "Say in one line what it covers.";
    setErrors(found);
    if (Object.keys(found).length) return;
    const input = {
      ...values,
      name: values.name.trim(),
      description: values.description.trim(),
      example: values.example.trim(),
    };
    try {
      if (type) await update.mutateAsync({ id: type.id, ...input });
      else await create.mutateAsync(input);
      onSaved(input.name);
    } catch (caught) {
      if (caught instanceof ApiError && caught.code === "validation_error") {
        setErrors(caught.fields);
      }
      setError(queryTypeError(caught));
    }
  }

  return (
    <form
      onSubmit={(event) => void onSubmit(event)}
      aria-label={type ? `Edit ${type.name}` : "New query type"}
      className="flex flex-col gap-3 rounded-[10px] border border-nx-field p-4 dark:border-[#2a4b55]"
    >
      <TextField
        label="Name"
        value={values.name}
        maxLength={50}
        placeholder="Billing"
        error={errors.name}
        onChange={(event) => setValues({ ...values, name: event.target.value })}
      />
      <TextField
        label="What it covers (one line)"
        value={values.description}
        maxLength={300}
        placeholder="Invoices, refunds and payments"
        hint="The assistant reads this to choose the type."
        error={errors.description}
        onChange={(event) => setValues({ ...values, description: event.target.value })}
      />
      <TextField
        label="Example question (optional)"
        value={values.example}
        maxLength={300}
        placeholder="Where is my refund?"
        error={errors.example}
        onChange={(event) => setValues({ ...values, example: event.target.value })}
      />
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1 text-[13px] font-semibold">Specialists</legend>
        {people.length === 0 ? (
          <p className="text-sm text-nx-muted">
            Add a teammate as Handoff specialist first (owners can answer too).
          </p>
        ) : (
          people.map((person) => (
            <label key={person.id} className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={values.specialist_ids.includes(person.id)}
                onChange={() => toggle(person.id)}
              />
              {person.name}
              <span className="text-xs text-nx-muted">{person.role_name}</span>
            </label>
          ))
        )}
        {errors.specialist_ids ? (
          <p className="text-sm text-[#b3261e]">{errors.specialist_ids}</p>
        ) : null}
      </fieldset>
      {error ? <FormMessage kind="error">{error}</FormMessage> : null}
      <div className="flex gap-2">
        <Button type="submit" disabled={busy}>
          {busy ? "Saving…" : "Save"}
        </Button>
        <Button variant="secondary" onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
