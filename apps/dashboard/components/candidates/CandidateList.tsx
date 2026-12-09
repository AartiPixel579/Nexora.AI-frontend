"use client";

/**
 * Learned answers with their review status (F07): edit, approve or reject pending ones.
 * Approve is only offered once the answer has a question and no personal data; the
 * backend checks the same again (409 / 422) and its message is shown.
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

export function CandidateList({ candidates }: { candidates: KnowledgeCandidate[] }) {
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
          text: `"${titleOf(candidate)}" was added to Knowledge. The chatbot can use it once it has been processed.`,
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
        <p className="text-sm text-slate-600">No answers here.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
          {candidates.map((candidate) => {
            const pending = candidate.status === "pending";
            const blocker = pending ? approvalBlocker(candidate) : null;
            return (
              <li
                key={candidate.id}
                aria-label={titleOf(candidate)}
                className="flex flex-col gap-2 p-4"
              >
                <div className="flex flex-wrap items-center gap-3">
                  <CandidateStatusBadge status={candidate.status} />
                  <span className="text-xs text-slate-500">
                    Offered {formatDate(candidate.created_at)}
                  </span>
                  {pending ? (
                    <span className="ml-auto flex flex-wrap gap-2">
                      <Button
                        variant="secondary"
                        onClick={() => setEditing(editing === candidate.id ? null : candidate.id)}
                      >
                        Edit
                      </Button>
                      <Button
                        onClick={() => setReview({ action: "approve", candidate })}
                        disabled={blocker !== null}
                        title={blocker ?? undefined}
                      >
                        Approve
                      </Button>
                      <Button
                        variant="danger"
                        onClick={() => setReview({ action: "reject", candidate })}
                      >
                        Reject
                      </Button>
                    </span>
                  ) : null}
                </div>

                <div>
                  <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">
                    Question
                  </p>
                  {candidate.question.trim() ? (
                    <p className="font-medium">{candidate.question}</p>
                  ) : (
                    <p className="text-sm text-amber-800">
                      No question yet. Use Edit to write what the end user asked.
                    </p>
                  )}
                </div>
                <div>
                  <p className="text-xs font-medium tracking-wide text-slate-500 uppercase">
                    Answer
                  </p>
                  <p className="text-sm whitespace-pre-wrap text-slate-800">{candidate.answer}</p>
                </div>

                {pending && candidate.contains_personal_data ? (
                  <PersonalDataWarning types={candidate.personal_data_types} />
                ) : null}
                {blocker ? (
                  <p className="text-xs text-slate-600">Before approving: {blocker}</p>
                ) : null}

                {candidate.reviewed_by ? (
                  <p className="text-xs text-slate-600">
                    {candidate.status === "approved" ? "Approved" : "Rejected"} by{" "}
                    {candidate.reviewed_by.name} on {formatDate(candidate.reviewed_at)}
                    {candidate.review_note ? ` · Note: ${candidate.review_note}` : ""}
                  </p>
                ) : null}
                {candidate.status === "approved" && candidate.knowledge_source_id ? (
                  <Link
                    href="/knowledge"
                    className="text-sm font-medium text-indigo-700 hover:underline"
                  >
                    See it in Knowledge
                  </Link>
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
              ? "Add this answer to your chatbot's knowledge?"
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
              &quot;{titleOf(review.candidate)}&quot; becomes a learned answer. The chatbot can give
              it to <strong>every</strong> end user once it has been processed.
            </p>
          ) : (
            <p>
              &quot;{titleOf(review.candidate)}&quot; is not added to the chatbot&apos;s knowledge.
              This cannot be undone.
            </p>
          )}
        </ConfirmDialog>
      ) : null}
    </div>
  );
}
