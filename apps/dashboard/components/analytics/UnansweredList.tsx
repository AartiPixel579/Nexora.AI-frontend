/**
 * Questions the chatbot could not answer, most frequent first, with a bar per question (F11).
 * They tell the client which knowledge to add. The backend already removed personal data.
 */
import type { UnansweredQuestion } from "@/lib/api";
import { formatNumber } from "@/lib/analytics";
import { formatDate } from "@/lib/format";

export function UnansweredList({ questions }: { questions: UnansweredQuestion[] }) {
  if (questions.length === 0) {
    return (
      <p className="text-sm text-slate-600">
        No unanswered questions in this period. The chatbot answered everything it was asked.
      </p>
    );
  }

  const most = Math.max(...questions.map((question) => question.count));
  return (
    <ol className="flex flex-col divide-y divide-slate-200">
      {questions.map((question) => (
        <li
          key={question.question}
          aria-label={question.question}
          className="flex flex-col gap-1 py-3"
        >
          <div className="flex items-baseline justify-between gap-4">
            <span className="text-sm text-slate-900">{question.question}</span>
            <span className="text-xs whitespace-nowrap text-slate-500">
              Last asked {formatDate(question.last_asked_at)}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <div className="h-2 flex-1 rounded-full bg-slate-100" aria-hidden="true">
              <div
                className="h-2 rounded-full bg-indigo-500"
                style={{ width: `${(question.count / most) * 100}%` }}
              />
            </div>
            <span className="w-24 text-right text-xs text-slate-700">
              Asked {formatNumber(question.count)} {question.count === 1 ? "time" : "times"}
            </span>
          </div>
        </li>
      ))}
    </ol>
  );
}
