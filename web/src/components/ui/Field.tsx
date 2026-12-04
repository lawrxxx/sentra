"use client";

import { useId, type InputHTMLAttributes, type ReactNode } from "react";

export function Field({
  label,
  hint,
  suffix,
  error,
  action,
  id,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & {
  label: ReactNode;
  hint?: ReactNode;
  suffix?: ReactNode;
  error?: string;
  /** Shown to the right of the label, such as a "use all" button. Kept outside the label so it doesn't take its name. */
  action?: ReactNode;
}) {
  const auto = useId();
  const inputId = id ?? auto;
  const noteId = `${inputId}-note`;
  return (
    <div>
      <div className="flex items-baseline justify-between gap-4">
        <label htmlFor={inputId} className="font-bold">
          {label}
        </label>
        {action && <span className="text-s">{action}</span>}
      </div>
      <div className="mt-2 flex items-center rounded-md bg-ivory focus-within:outline-3 focus-within:outline-forest focus-within:outline-offset-2">
        <input
          id={inputId}
          aria-describedby={error || hint ? noteId : undefined}
          aria-invalid={error ? true : undefined}
          className="tabular w-full min-w-0 rounded-md bg-transparent px-4 py-3.5 text-m outline-none placeholder:text-stone"
          {...props}
        />
        {suffix && (
          <span aria-hidden className="shrink-0 pr-4 font-bold">
            {suffix}
          </span>
        )}
      </div>
      {error ? (
        <p id={noteId} role="alert" className="mt-2 text-s font-bold">
          {error}
        </p>
      ) : (
        hint && (
          <p id={noteId} className="mt-2 text-s text-stone">
            {hint}
          </p>
        )
      )}
    </div>
  );
}
