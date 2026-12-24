/** A source's status as a coloured badge with a short explanation (F03). */
import type { KnowledgeSourceStatus } from "@/lib/api";

export const STATUS_INFO: Record<
  KnowledgeSourceStatus,
  { label: string; look: string; help: string }
> = {
  pending: {
    label: "Waiting for review",
    look: "bg-amber-100 text-amber-800",
    help: "An owner or admin must approve it before the chatbot learns it.",
  },
  approved: {
    label: "Queued",
    look: "bg-sky-100 text-sky-800",
    help: "Approved; processing starts soon.",
  },
  ingesting: {
    label: "Processing",
    look: "bg-sky-100 text-sky-800",
    help: "Reading and preparing the content.",
  },
  partially_ready: {
    label: "Partly ready",
    look: "bg-teal-100 text-teal-800",
    help: "The chatbot already answers from the pages that are ready; the rest is still being read.",
  },
  ready: {
    label: "Ready",
    look: "bg-green-100 text-green-800",
    help: "The chatbot answers from it.",
  },
  failed: {
    label: "Failed",
    look: "bg-red-100 text-red-800",
    help: "Processing failed; see the reason.",
  },
  rejected: {
    label: "Rejected",
    look: "bg-slate-200 text-slate-700",
    help: "Not approved; see the reason.",
  },
  deleting: {
    // Decision 0034: "Deleting" while the worker removes the content, "Deleted" once done
    label: "Deleting",
    look: "bg-slate-200 text-slate-700",
    help: "The chatbot no longer uses it. Its content is being removed; then it can be restored for 30 days.",
  },
  deleted: {
    label: "Deleted",
    look: "bg-slate-200 text-slate-500",
    help: "The chatbot no longer uses it. It can be restored for 30 days after the delete, then it is removed permanently.",
  },
};

export function StatusBadge({ status }: { status: KnowledgeSourceStatus }) {
  const info = STATUS_INFO[status];
  return (
    <span
      title={info.help}
      className={`rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ${info.look}`}
    >
      {info.label}
    </span>
  );
}
