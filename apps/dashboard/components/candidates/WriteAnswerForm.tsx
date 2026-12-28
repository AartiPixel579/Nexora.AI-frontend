"use client";

/**
 * "Write an answer" (backend decision 0037): a teammate teaches the assistant the answer to a
 * question it could not answer. It goes to Learned answers and waits for an owner or admin,
 * like answers from handed-over chats. Used on Learned answers (unanswered questions) and in
 * Conversations (under an answer the assistant could not give).
 */
import { useState, type FormEvent } from "react";

import { useWriteAnswer } from "@/lib/candidates";
import { ApiError, errorMessage } from "@/lib/errors";

import { Button, FormMessage, TextField } from "../ui";

type Props = {
  /** The visitor's question (masked); it can still be improved before sending */
  question: string;
  onDone: (sent: boolean) => void;
};

export function WriteAnswerForm({ question: asked, onDone }: Props) {
  const write = useWriteAnswer();
  const [question, setQuestion] = useState(asked);
  const [answer, setAnswer] = useState("");
  const [error, setError] = useState<string | null>(null);
  const ready = question.trim() !== "" && answer.trim() !== "";

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!ready) return;
    setError(null);
    try {
      await write.mutateAsync({ question: question.trim(), answer: answer.trim() });
      onDone(true);
    } catch (caught) {
      setError(
        caught instanceof ApiError && caught.status === 409
          ? "An answer to this question is already waiting for review. Edit it in Learned answers."
          : errorMessage(caught),
      );
    }
  }

  return (
    <form
      aria-label="Write an answer"
      onSubmit={(event) => void onSubmit(event)}
      className="flex flex-col gap-3 rounded-xl border border-nx-line bg-white p-4 dark:border-nx-line-dark dark:bg-nx-card-dark"
    >
      {error ? <FormMessage kind="error">{error}</FormMessage> : null}
      <TextField
        label="Question"
        value={question}
        maxLength={1000}
        onChange={(event) => setQuestion(event.target.value)}
      />
      <label className="flex flex-col gap-1.5 text-[13px] font-semibold text-nx-ink dark:text-[#dceaee]">
        Answer
        <textarea
          value={answer}
          rows={4}
          maxLength={5000}
          required
          onChange={(event) => setAnswer(event.target.value)}
          className="rounded-[10px] border border-nx-field bg-white px-3 py-2.5 text-sm font-normal text-nx-ink focus:border-nx-teal focus:ring-2 focus:ring-nx-teal/25 focus:outline-none dark:border-[#2a4b55] dark:bg-nx-navy dark:text-[#e6f0f3]"
        />
      </label>
      <p className="text-xs text-nx-muted dark:text-[#9fc0c8]">
        It goes to Learned answers. Once an owner or admin approves it, your assistant gives this
        answer to every visitor who asks.
      </p>
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="secondary" onClick={() => onDone(false)} disabled={write.isPending}>
          Cancel
        </Button>
        <Button type="submit" disabled={!ready || write.isPending}>
          {write.isPending ? "Sending…" : "Send for review"}
        </Button>
      </div>
    </form>
  );
}
