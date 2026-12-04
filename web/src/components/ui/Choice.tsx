import { Check } from "lucide-react";
import type { ReactNode } from "react";

/**
 * One selectable option. Unselected options sit on a soft surface; the chosen one turns fern
 * and gains a check, so the choice reads at a glance without borders.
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
  surface = "mint",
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
  /** The colour of an unselected option. Use "ivory" when the choice sits on a mint surface. */
  surface?: "mint" | "ivory";
}) {
  const idle = surface === "mint" ? "bg-mint hover:bg-fern" : "bg-ivory hover:bg-fern";
  return (
    <label
      className={`flex cursor-pointer items-start gap-4 rounded-md px-5 py-4 ${checked ? "bg-fern" : idle} ${
        disabled ? "cursor-not-allowed opacity-60" : ""
      } has-focus-visible:outline-3 has-focus-visible:outline-forest has-focus-visible:outline-offset-2`}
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
        className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center ${type === "radio" ? "rounded-full" : "rounded-[6px]"} ${
          checked ? "bg-forest text-ivory" : surface === "mint" ? "bg-ivory" : "bg-mint"
        }`}
      >
        {checked && <Check size={16} strokeWidth={3} />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-bold">{title}</span>
        {description && <span className="mt-0.5 block text-s">{description}</span>}
      </span>
      {aside && <span className="shrink-0 pt-0.5 text-s font-bold tabular">{aside}</span>}
    </label>
  );
}
