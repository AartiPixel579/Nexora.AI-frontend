"use client";

/**
 * Edit a pending learned answer's question and answer (F07). This is how a knowledge editor
 * writes a missing question or removes personal data before approving. The backend scans
 * the new text again and reports whether personal data is still in it.
 */
import { useId, useState } from "react";

import type { KnowledgeCandidate } from "@/lib/api";
import { useUpdateCandidate } from "@/lib/candidates";
import { ApiError, errorMessage } from "@/lib/errors";

import { Button, FormMessage } from "../ui";
import { CANDIDATE_CONFLICT } from "./messages";

type Props = {
  candidate: KnowledgeCandidate;
  onDone: (saved: KnowledgeCandidate | null) => void;
};

export function CandidateEditor({ candidate, onDone }: Props) {
  const [question, setQuestion] = useState(candidate.question);
  const [answer, setAnswer] = useState(candidate.answer);
  const [error, setError] = useState<string | null>(null);
  const update = useUpdateCandidate();

  const changed = {
    ...(question.trim() !== candidate.question ? { question: question.trim() } : {}),
    ...(answer.trim() !== candidate.answer ? { answer: answer.trim() } : {}),
  };
  const canSave = Object.keys(changed).length > 0 && question.trim() !== "" && answer.trim() !== "";

  async function save() {
    setError(null);
    try {
      onDone(await update.mutateAsync({ id: candidate.id, ...changed }));
    } catch (caught) {
      const fields = caught instanceof ApiError ? Object.values(caught.fields) : [];
      setError(fields[0] ?? errorMessage(caught, { conflict: CANDIDATE_CONFLICT }));
    }
  }

  return (
    <div className="mt-2 flex flex-col gap-3 rounded-md border border-slate-200 p-4">
      {error ? <FormMessage kind="error">{error}</FormMessage> : null}
      <TextArea
        label="Question"
        hint="What the end user asked, in general words."
        rows={2}
        value={question}
        onChange={setQuestion}
      />
      <TextArea label="Answer" rows={6} value={answer} onChange={setAnswer} />
      <div className="flex gap-2">
        <Button onClick={() => void save()} disabled={update.isPending || !canSave}>
          {update.isPending ? "Saving…" : "Save changes"}
        </Button>
        <Button variant="secondary" onClick={() => onDone(null)} disabled={update.isPending}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

function TextArea({
  label,
  hint,
  rows,
  value,
  onChange,
}: {
  label: string;
  hint?: string;
  rows: number;
  value: string;
  onChange: (value: string) => void;
}) {
  const id = useId();
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-slate-700">
        {label}
      </label>
      <textarea
        id={id}
        rows={rows}
        value={value}
        aria-describedby={hint ? `${id}-hint` : undefined}
        aria-invalid={value.trim() === "" ? true : undefined}
        onChange={(event) => onChange(event.target.value)}
        className="rounded-md border border-slate-300 px-3 py-2 text-sm"
      />
      {hint ? (
        <p id={`${id}-hint`} className="text-xs text-slate-500">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
