"use client";

/** A colour: a colour picker and the same value as a hex code (#RRGGBB) to type in. */
import { useId } from "react";

export const HEX_COLOR = /^#[0-9A-Fa-f]{6}$/;

type Props = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  error?: string;
};

export function ColorField({ label, value, onChange, disabled, error }: Props) {
  const id = useId();
  const invalid = !HEX_COLOR.test(value);
  const message = error ?? (invalid ? "Use a colour code like #4F46E5." : undefined);
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className="text-sm font-medium text-slate-700">
        {label}
      </label>
      <div className="flex items-center gap-2">
        <input
          type="color"
          aria-label={`${label} picker`}
          value={invalid ? "#000000" : value}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value.toUpperCase())}
          className="h-9 w-12 cursor-pointer rounded border border-slate-300 disabled:cursor-not-allowed"
        />
        <input
          id={id}
          value={value}
          disabled={disabled}
          maxLength={7}
          aria-invalid={message ? true : undefined}
          aria-describedby={message ? `${id}-error` : undefined}
          onChange={(event) => onChange(event.target.value.trim())}
          className={`w-28 rounded-md border px-3 py-2 font-mono text-sm disabled:bg-slate-100 ${
            message ? "border-red-500" : "border-slate-300"
          }`}
        />
      </div>
      {message ? (
        <p id={`${id}-error`} className="text-sm text-red-700">
          {message}
        </p>
      ) : null}
    </div>
  );
}
