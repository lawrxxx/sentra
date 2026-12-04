import { Check } from "lucide-react";
import type { ReactNode } from "react";

/**
 * One selectable option. Options sit on the card surface; the chosen one takes the soft green
 * tint and a filled marker, so the choice reads at a glance without heavy borders.
 */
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
  onCard = false,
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
  /** Use when the choice sits on a card, so unselected options stay visible. */
  onCard?: boolean;
}) {
  return (
    <label
      className={`flex cursor-pointer items-start gap-3.5 rounded-sm px-4 py-3.5 ${checked ? "bg-leaf" : onCard ? "bg-paper hover:bg-sand" : "bg-card hover:bg-sand"} ${
        disabled ? "cursor-not-allowed opacity-60" : ""
      } has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-forest`}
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
      <span
        aria-hidden
        className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center ${type === "radio" ? "rounded-full" : "rounded-[5px]"} ${
          checked ? "bg-forest text-card" : "outline-2 -outline-offset-2 outline-muted/50"
        }`}
      >
        {checked && <Check size={13} strokeWidth={3.25} />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-bold">{title}</span>
        {description && <span className="mt-0.5 block text-s text-muted">{description}</span>}
      </span>
      {aside && <span className="shrink-0 pt-0.5 text-s font-bold tabular">{aside}</span>}
    </label>
  );
}
