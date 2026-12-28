"use client";

/**
 * Learned answers > Unanswered questions (backend decision 0037): what visitors asked that
 * the assistant could not answer, most asked first, with "Write an answer". A question that
 * already has an answer says so, so nobody answers it twice.
 */
import { useState } from "react";

import type { UnansweredQuestion } from "@/lib/api";
import { formatDate } from "@/lib/format";

import { Button, FormMessage } from "../ui";

import { WriteAnswerForm } from "./WriteAnswerForm";

type Question = UnansweredQuestion;

const ANSWER_STATE: Record<string, { label: string; look: string } | undefined> = {
  pending: { label: "Answer waiting for review", look: "bg-amber-100 text-amber-800" },
  approved: { label: "Answered", look: "bg-green-100 text-green-800" },
};

export function UnansweredList({ questions }: { questions: Question[] }) {
  const [writing, setWriting] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);

  if (questions.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-nx-field px-6 py-10 text-center text-sm text-nx-muted dark:border-[#2a4b55] dark:text-[#9fc0c8]">
        No unanswered questions in the last 30 days.
      </p>
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {sent ? (
        <FormMessage kind="success">
          Your answer to &ldquo;{sent}&rdquo; is waiting for review.
        </FormMessage>
      ) : null}
      <ul className="flex flex-col gap-3">
        {questions.map((item) => {
          const state = item.learned_answer ? ANSWER_STATE[item.learned_answer.status] : undefined;
          return (
            <li
              key={item.question}
              aria-label={item.question}
              className="nexora-glass flex flex-col gap-3 rounded-2xl px-6 py-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-display text-base font-semibold break-words text-nx-ink dark:text-white">
                    &ldquo;{item.question}&rdquo;
                  </p>
                  <p className="text-xs text-nx-muted dark:text-[#9fc0c8]">
                    Asked {item.count} {item.count === 1 ? "time" : "times"} · last{" "}
                    {formatDate(item.last_asked_at)}
                  </p>
                </div>
                {state ? (
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${state.look}`}
                  >
                    {state.label}
                  </span>
                ) : writing !== item.question ? (
                  <Button
                    onClick={() => {
                      setSent(null);
                      setWriting(item.question);
                    }}
                  >
                    Write an answer
                  </Button>
                ) : null}
              </div>
              {writing === item.question ? (
                <WriteAnswerForm
                  question={item.question}
                  onDone={(done) => {
                    setWriting(null);
                    if (done) setSent(item.question);
                  }}
                />
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
