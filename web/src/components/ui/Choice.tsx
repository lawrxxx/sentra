import type { ReactNode } from "react";

/** A single selectable option. Selection is shown by a filled block and bold label, not a border. */
export function Choice({
  name,
  value,
  checked,
  onChange,
  title,
  description,
  aside,
  disabled,
  type = "radio",
}: {
  name: string;
  value: string;
  checked: boolean;
  onChange: (value: string) => void;
  title: ReactNode;
  description?: ReactNode;
  aside?: ReactNode;
  disabled?: boolean;
  type?: "radio" | "checkbox";
}) {
  return (
    <label
      className={`flex cursor-pointer gap-4 px-4 py-4 ${checked ? "bg-ink text-paper" : "bg-mist hover:bg-sage"} ${
        disabled ? "cursor-not-allowed opacity-60" : ""
      }`}
    >
      <input
        type={type}
        name={name}
        value={value}
        checked={checked}
        disabled={disabled}
        onChange={() => onChange(value)}
        className="sr-only"
      />
      <span aria-hidden className={`mt-1.5 block h-3 w-3 shrink-0 ${checked ? "bg-sage" : "bg-paper"}`} />
      <span className="min-w-0 flex-1">
        <span className="block font-bold">{title}</span>
        {description && <span className={`mt-1 block text-s ${checked ? "text-sage" : "text-ash"}`}>{description}</span>}
      </span>
      {aside && <span className="shrink-0 text-s font-bold tabular">{aside}</span>}
    </label>
  );
}
