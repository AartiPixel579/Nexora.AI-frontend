/** Small building blocks shared by the dashboard's forms (F02). */
import { useId, type ComponentProps, type InputHTMLAttributes, type ReactNode } from "react";

const BUTTON_LOOKS = {
  primary:
    "bg-gradient-to-r from-cyan-400 via-sky-500 to-purple-500 text-white font-semibold shadow-[0_0_22px_rgba(34,211,238,0.3),0_0_18px_rgba(168,85,247,0.22)] hover:brightness-110 active:scale-[0.99]",
  secondary:
    "border border-slate-300 bg-white text-slate-800 hover:border-slate-400 hover:bg-slate-50 dark:border-white/20 dark:bg-white/8 dark:text-slate-100 dark:backdrop-blur-md dark:hover:border-cyan-400/45 dark:hover:bg-white/12",
  danger: "bg-rose-500/90 text-white shadow-[0_0_16px_rgba(244,63,94,0.28)] hover:bg-rose-500",
} as const;

/** A button; type "button" unless you say type="submit" (so it never submits by accident). */
export function Button({
  variant = "primary",
  className = "",
  type = "button",
  ...props
}: ComponentProps<"button"> & { variant?: keyof typeof BUTTON_LOOKS }) {
  const look = BUTTON_LOOKS[variant];
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center rounded-lg px-4 py-2 text-sm font-medium transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-50 ${look} ${className}`}
      {...props}
    />
  );
}

type TextFieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string;
  hint?: string;
};

/** A labelled input with its error message underneath (linked for screen readers). */
export function TextField({ label, error, hint, id, className = "", ...props }: TextFieldProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const describedBy = error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className="text-sm font-medium text-slate-700 dark:text-slate-200">
        {label}
      </label>
      <input
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`rounded-lg border bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:ring-2 focus:ring-cyan-400/25 focus:outline-none disabled:bg-slate-100 disabled:text-slate-500 dark:bg-slate-950/70 dark:text-slate-100 dark:placeholder:text-slate-500 dark:disabled:bg-slate-900/50 ${
          error
            ? "border-rose-500 focus:border-rose-500 dark:border-rose-400/80 dark:focus:border-rose-400"
            : "border-slate-300 focus:border-cyan-500 dark:border-white/15 dark:focus:border-cyan-400/70"
        } ${className}`}
        {...props}
      />
      {error ? (
        <p id={`${inputId}-error`} className="text-sm text-rose-700 dark:text-rose-300">
          {error}
        </p>
      ) : hint ? (
        <p id={`${inputId}-hint`} className="text-xs text-slate-500 dark:text-slate-400">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function FormMessage({
  kind,
  children,
}: {
  kind: "error" | "success";
  children: ReactNode;
}) {
  return kind === "error" ? (
    <p
      role="alert"
      className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-2.5 text-sm text-rose-800 dark:border-rose-400/30 dark:bg-rose-500/10 dark:text-rose-200 dark:backdrop-blur-md"
    >
      {children}
    </p>
  ) : (
    <p
      role="status"
      className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800 dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-200 dark:backdrop-blur-md"
    >
      {children}
    </p>
  );
}

export function Card({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="nexora-glass animate-nexora-fade-up rounded-2xl p-6 transition-colors duration-300 hover:border-cyan-400/28">
      {title ? (
        <h2 className="mb-4 text-lg font-semibold text-slate-900 dark:text-white">{title}</h2>
      ) : null}
      {children}
    </section>
  );
}

export function Spinner({ label = "Loading…" }: { label?: string }) {
  return (
    <div
      role="status"
      className="flex flex-col items-center justify-center gap-3 p-10 text-center text-slate-500 dark:text-slate-400"
    >
      <span
        aria-hidden="true"
        className="h-7 w-7 animate-spin rounded-full border-2 border-cyan-400/25 border-t-cyan-400"
      />
      <span className="text-sm">{label}</span>
    </div>
  );
}
