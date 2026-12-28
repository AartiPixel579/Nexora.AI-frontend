/**
 * Questions the chatbot could not answer, most frequent first (F11), one line each as in the
 * mockup, with "Add knowledge" and "Write an answer" (backend 0037) for those who may.
 * The backend already removed personal data.
 */
import Link from "next/link";

import type { UnansweredQuestion } from "@/lib/api";
import { formatShort } from "@/lib/format";

const LINK = "text-[13px] font-semibold text-nx-teal underline dark:text-nx-cyan";

export function UnansweredList({
  questions,
  canAdd = false,
  canWrite = false,
}: {
  questions: UnansweredQuestion[];
  canAdd?: boolean;
  canWrite?: boolean;
}) {
  if (questions.length === 0) {
    return (
      <p className="text-sm text-nx-muted dark:text-[#9fc0c8]">
        No unanswered questions in this period. The chatbot answered everything it was asked.
      </p>
    );
  }

  return (
    <ol className="flex flex-col divide-y divide-nx-line dark:divide-nx-line-dark">
      {questions.map((question) => (
        <li
          key={question.question}
          aria-label={question.question}
          className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5"
        >
          <span className="min-w-0 flex-[1_1_240px] text-sm break-words text-nx-ink dark:text-white">
            {question.question}
          </span>
          <span className="text-xs whitespace-nowrap text-nx-muted dark:text-[#9fc0c8]">
            {question.count}× · {formatShort(question.last_asked_at)}
          </span>
          {canAdd ? (
            <Link href="/knowledge" className={LINK}>
              Add knowledge
            </Link>
          ) : null}
          {canWrite ? (
            <Link href="/learned-answers?tab=unanswered" className={LINK}>
              Write an answer
            </Link>
          ) : null}
        </li>
      ))}
    </ol>
  );
}
