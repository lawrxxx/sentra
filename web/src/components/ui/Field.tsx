import type { InputHTMLAttributes, ReactNode } from "react";

export function Field({
  label,
  hint,
  suffix,
  error,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: ReactNode; suffix?: ReactNode; error?: string }) {
  return (
    <label className="block">
      <span className="block text-s font-bold">{label}</span>
      <span className="mt-2 flex items-center bg-mist focus-within:outline-2 focus-within:outline-guard focus-within:outline-offset-2">
        <input
          className="tabular w-full min-w-0 bg-transparent px-4 py-3 text-m outline-none placeholder:text-ash"
          {...props}
        />
        {suffix && <span className="shrink-0 pr-4 text-s font-bold">{suffix}</span>}
      </span>
      {error ? (
        <span role="alert" className="mt-2 block text-s font-bold">
          {error}
        </span>
      ) : (
        hint && <span className="mt-2 block text-s text-ash">{hint}</span>
      )}
    </label>
  );
}
