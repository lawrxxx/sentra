"use client";

import { useId, type InputHTMLAttributes, type ReactNode } from "react";

export function Field({
  label,
  hint,
  suffix,
  error,
  action,
  id,
  large = false,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & {
  label: ReactNode;
  hint?: ReactNode;
  suffix?: ReactNode;
  error?: string;
  /** Shown to the right of the label, such as a "use all" button. Kept outside the label so it doesn't take its name. */
  action?: ReactNode;
  /** A bigger input for the amount on money screens. */
  large?: boolean;
}) {
  const auto = useId();
  const inputId = id ?? auto;
  const noteId = `${inputId}-note`;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-4">
        <label htmlFor={inputId} className="text-s font-bold">
          {label}
        </label>
        {action && <span className="text-s">{action}</span>}
      </div>
      <div
        className={`mt-1.5 flex items-center rounded-sm bg-slate focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-lime ${
          error ? "outline-2 outline-coral" : ""
        }`}
      >
        <input
          id={inputId}
          aria-describedby={error || hint ? noteId : undefined}
          aria-invalid={error ? true : undefined}
          className={`tabular w-full min-w-0 bg-transparent px-3.5 outline-none placeholder:text-muted ${large ? "display py-2 text-xl" : "py-2.5"}`}
          {...props}
        />
        {suffix && (
          <span aria-hidden className="shrink-0 pr-3.5 font-bold text-muted">
            {suffix}
          </span>
        )}
      </div>
      {error ? (
        <p id={noteId} role="alert" className="mt-1.5 text-s font-bold text-coral">
          {error}
        </p>
      ) : (
        hint && (
          <p id={noteId} className="mt-1.5 text-s text-muted">
            {hint}
          </p>
        )
      )}
    </div>
  );
}
