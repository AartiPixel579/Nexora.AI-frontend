"use client";

/**
 * Learned answers as cards (F07, decision 0012): query type, who answered and when, the
 * question and the answer. Pending ones can be edited (knowledge editors too) and approved or
 * rejected (owners and admins only, backend 0013 update). Approve is only offered once the
 * answer has a question and no personal data; the backend checks the same again (409 / 422)
 * and its message is shown.
 */
import Link from "next/link";
import { useState } from "react";

import type { KnowledgeCandidate } from "@/lib/api";
import { approvalBlocker, useApproveCandidate, useRejectCandidate } from "@/lib/candidates";
import { errorMessage } from "@/lib/errors";
import { formatDate } from "@/lib/format";

import { ConfirmDialog } from "../ConfirmDialog";
import { Button, FormMessage, TextField } from "../ui";
import { CandidateEditor } from "./CandidateEditor";
import { CandidateStatusBadge } from "./CandidateStatusBadge";
import { CANDIDATE_CONFLICT } from "./messages";
import { PersonalDataWarning } from "./PersonalDataWarning";

type Review = { action: "approve" | "reject"; candidate: KnowledgeCandidate };
type Message = { kind: "error" | "success"; text: string; toKnowledge?: boolean };

function titleOf(candidate: KnowledgeCandidate): string {
  return candidate.question.trim() || "Answer without a question";
}

type Props = {
  candidates: KnowledgeCandidate[];
  /** Owners and admins approve and reject; knowledge editors only edit */
  canApprove: boolean;
  emptyText: string;
};

/** "answered by Ritesh · 23 Dec 2026" (or only the date for answers from before the name). */
function answeredText(candidate: KnowledgeCandidate): string {
  const when = formatDate(candidate.created_at);
  return candidate.answered_by ? `Answered by ${candidate.answered_by.name} · ${when}` : when;
}

export function CandidateList({ candidates, canApprove, emptyText }: Props) {
  const [review, setReview] = useState<Review | null>(null);
  const [note, setNote] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [message, setMessage] = useState<Message | null>(null);
  const approve = useApproveCandidate();
  const reject = useRejectCandidate();

  function closeDialog() {
    setReview(null);
    setNote("");
  }

  async function runReview() {
    if (!review) return;
    const { action, candidate } = review;
    setMessage(null);
    try {
      if (action === "approve") {
        await approve.mutateAsync({ id: candidate.id, note });
        setMessage({
          kind: "success",
          text: `"${titleOf(candidate)}" was added to Knowledge. Your assistant can use it once it has been processed.`,
          toKnowledge: true,
        });
      } else {
        await reject.mutateAsync({ id: candidate.id, note });
        setMessage({ kind: "success", text: `"${titleOf(candidate)}" was rejected.` });
      }
    } catch (caught) {
      setMessage({ kind: "error", text: errorMessage(caught, { conflict: CANDIDATE_CONFLICT }) });
    }
    closeDialog();
  }

  return (
    <div className="flex flex-col gap-3">
      {message ? (
        <FormMessage kind={message.kind}>
          {message.text}{" "}
          {message.toKnowledge ? (
            <Link href="/knowledge" className="font-medium underline">
              Open Knowledge
            </Link>
          ) : null}
        </FormMessage>
      ) : null}

      {candidates.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-nx-field px-6 py-10 text-center text-sm text-nx-muted dark:border-[#2a4b55] dark:text-[#9fc0c8]">
          {emptyText}
        </p>
      ) : (
        <ul className="flex flex-col gap-4">
          {candidates.map((candidate) => {
            const pending = candidate.status === "pending";
            const blocker = pending ? approvalBlocker(candidate) : null;
            return (
              <li
                key={candidate.id}
                aria-label={titleOf(candidate)}
                className="nexora-glass flex flex-col gap-3 rounded-2xl px-6 py-5"
              >
                <div className="flex flex-wrap items-center gap-2">
                  {candidate.query_type ? (
                    <span className="rounded-full bg-nx-tint px-2.5 py-0.5 text-xs font-semibold text-nx-teal dark:bg-[#16424d] dark:text-nx-cyan">
                      {candidate.query_type.name}
                    </span>
                  ) : null}
                  {pending ? null : <CandidateStatusBadge status={candidate.status} />}
                  <span className="text-xs text-nx-muted dark:text-[#9fc0c8]">
                    {answeredText(candidate)}
                  </span>
                </div>

                {candidate.question.trim() ? (
                  <h2 className="font-display text-lg font-semibold text-nx-ink dark:text-white">
                    &ldquo;{candidate.question}&rdquo;
                  </h2>
                ) : (
                  <p className="text-sm font-medium text-amber-800 dark:text-amber-300">
                    No question yet. Use Edit to write what the visitor asked.
                  </p>
                )}
                <div className="rounded-xl bg-nx-page px-4 py-3 dark:bg-[#0d222a]">
                  <p className="sr-only">Answer</p>
                  <p className="text-sm whitespace-pre-wrap text-nx-ink dark:text-[#e6f0f3]">
                    {candidate.answer}
                  </p>
                </div>

                {pending && candidate.contains_personal_data ? (
                  <PersonalDataWarning types={candidate.personal_data_types} />
                ) : null}
                {blocker && canApprove ? (
                  <p className="text-xs text-nx-muted dark:text-[#9fc0c8]">
                    Before approving: {blocker}
                  </p>
                ) : null}
                {pending && !canApprove ? (
                  <p className="text-xs text-nx-muted dark:text-[#9fc0c8]">
                    An owner or admin approves it into Knowledge.
                  </p>
                ) : null}

                {candidate.reviewed_by ? (
                  <p className="text-xs text-nx-muted dark:text-[#9fc0c8]">
                    {candidate.status === "approved" ? "Approved" : "Rejected"} by{" "}
                    {candidate.reviewed_by.name} on {formatDate(candidate.reviewed_at)}
                    {candidate.review_note ? ` · Note: ${candidate.review_note}` : ""}
                  </p>
                ) : null}
                {candidate.status === "approved" && candidate.knowledge_source_id ? (
                  <Link
                    href="/knowledge"
                    className="text-sm font-medium text-nx-teal hover:underline dark:text-nx-cyan"
                  >
                    See it in Knowledge
                  </Link>
                ) : null}

                {pending ? (
                  <div className="flex flex-wrap justify-end gap-2">
                    {canApprove ? (
                      <Button
                        variant="secondary"
                        onClick={() => setReview({ action: "reject", candidate })}
                      >
                        Reject
                      </Button>
                    ) : null}
                    <Button
                      variant="secondary"
                      onClick={() => setEditing(editing === candidate.id ? null : candidate.id)}
                    >
                      Edit
                    </Button>
                    {canApprove ? (
                      <Button
                        onClick={() => setReview({ action: "approve", candidate })}
                        disabled={blocker !== null}
                        title={blocker ?? undefined}
                      >
                        Approve and add to knowledge
                      </Button>
                    ) : null}
                  </div>
                ) : null}

                {editing === candidate.id ? (
                  <CandidateEditor
                    candidate={candidate}
                    onDone={(saved) => {
                      setEditing(null);
                      if (saved) {
                        setMessage({
                          kind: "success",
                          text: saved.contains_personal_data
                            ? "Saved. It still contains personal data."
                            : "Saved.",
                        });
                      }
                    }}
                  />
                ) : null}
              </li>
            );
          })}
        </ul>
      )}

      {review ? (
        <ConfirmDialog
          title={
            review.action === "approve"
              ? "Add this answer to your assistant's knowledge?"
              : "Reject this answer?"
          }
          confirmLabel={review.action === "approve" ? "Approve" : "Reject"}
          danger={review.action === "reject"}
          busy={approve.isPending || reject.isPending}
          extra={
            <TextField
              label="Note (optional)"
              value={note}
              maxLength={1000}
              onChange={(event) => setNote(event.target.value)}
            />
          }
          onConfirm={() => void runReview()}
          onCancel={closeDialog}
        >
          {review.action === "approve" ? (
            <p>
              &quot;{titleOf(review.candidate)}&quot; becomes a learned answer. Your assistant can
              give it to <strong>every</strong> visitor once it has been processed.
            </p>
          ) : (
            <p>
              &quot;{titleOf(review.candidate)}&quot; is not added to your assistant&apos;s
              knowledge. This cannot be undone.
            </p>
          )}
        </ConfirmDialog>
      ) : null}
    </div>
  );
}
