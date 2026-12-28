/** Small building blocks shared by the dashboard's forms (F02). */
import { useId, type ComponentProps, type InputHTMLAttributes, type ReactNode } from "react";

/** Button looks of the mockup (decision 0010): teal primary, outlined secondary. */
const BUTTON_LOOKS = {
  primary:
    "bg-nx-teal text-white font-semibold hover:bg-nx-teal-dark dark:bg-nx-cyan dark:text-nx-navy dark:hover:bg-[#5ee3e9]",
  secondary:
    "border border-nx-field bg-white font-semibold text-nx-ink hover:bg-nx-page dark:border-[#2a4b55] dark:bg-transparent dark:text-[#e6f0f3] dark:hover:bg-white/6",
  danger: "bg-[#b3261e] font-semibold text-white hover:bg-[#93201a]",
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
      className={`inline-flex min-h-10 items-center justify-center rounded-[10px] px-4 py-2 text-sm transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50 ${look} ${className}`}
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
      <label
        htmlFor={inputId}
        className="text-[13px] font-semibold text-nx-ink dark:text-[#dceaee]"
      >
        {label}
      </label>
      <input
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`min-h-11 rounded-[10px] border bg-white px-3 py-2.5 text-sm text-nx-ink placeholder:text-[#5e727b] transition-colors focus:ring-2 focus:ring-nx-teal/25 focus:outline-none disabled:bg-nx-page disabled:text-nx-muted dark:bg-nx-navy dark:text-[#e6f0f3] dark:placeholder:text-[#7fa4ae] dark:disabled:bg-[#0d222a] ${
          error
            ? "border-[#b3261e] focus:border-[#b3261e] dark:border-rose-400/80 dark:focus:border-rose-400"
            : "border-nx-field focus:border-nx-teal dark:border-[#2a4b55] dark:focus:border-nx-cyan"
        } ${className}`}
        {...props}
      />
      {error ? (
        <p id={`${inputId}-error`} className="text-sm text-[#b3261e] dark:text-rose-300">
          {error}
        </p>
      ) : hint ? (
        <p id={`${inputId}-hint`} className="text-xs text-nx-muted dark:text-[#9fc0c8]">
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
      className="rounded-xl border border-[#f3b4ae] bg-[#fdecea] px-4 py-2.5 text-sm text-[#a1251b] dark:border-rose-400/30 dark:bg-rose-500/10 dark:text-rose-200"
    >
      {children}
    </p>
  ) : (
    <p
      role="status"
      className="rounded-xl border border-[#a8dcc3] bg-[#e3f4ec] px-4 py-2.5 text-sm text-[#1f7a4f] dark:border-emerald-400/30 dark:bg-emerald-500/10 dark:text-emerald-200"
    >
      {children}
    </p>
  );
}

export function Card({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="nexora-glass rounded-2xl px-6 py-[22px]">
      {title ? (
        <h2 className="mb-4 text-[17px] font-semibold text-nx-ink dark:text-white">{title}</h2>
      ) : null}
      {children}
    </section>
  );
}

/** The top of a page (mockup): big title, one line of explanation, actions on the right. */
export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-[30px] leading-tight font-semibold text-nx-ink dark:text-white">
          {title}
        </h1>
        {description ? (
          <p className="mt-1.5 text-[15px] text-nx-muted dark:text-[#9fc0c8]">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2.5">{actions}</div> : null}
    </header>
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
        className="h-7 w-7 animate-spin rounded-full border-2 border-nx-teal/25 border-t-nx-teal dark:border-nx-cyan/25 dark:border-t-nx-cyan"
      />
      <span className="text-sm">{label}</span>
    </div>
  );
}
