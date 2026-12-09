/** A learned answer's review status as a coloured badge (F07). */
import type { CandidateStatus } from "@/lib/api";

export const CANDIDATE_STATUS_INFO: Record<
  CandidateStatus,
  { label: string; look: string; help: string }
> = {
  pending: {
    label: "Waiting for review",
    look: "bg-amber-100 text-amber-800",
    help: "Check the question and answer, then approve or reject it.",
  },
  approved: {
    label: "Added to knowledge",
    look: "bg-green-100 text-green-800",
    help: "It is a learned answer in Knowledge now.",
  },
  rejected: {
    label: "Rejected",
    look: "bg-slate-200 text-slate-700",
    help: "Not added to the chatbot's knowledge.",
  },
};

export function CandidateStatusBadge({ status }: { status: CandidateStatus }) {
  const info = CANDIDATE_STATUS_INFO[status];
  return (
    <span
      title={info.help}
      className={`rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ${info.look}`}
    >
      {info.label}
    </span>
  );
}
