/** A small set of mutually exclusive options, such as which token or which balance. */
export function Segmented<T extends string | number>({
  label,
  options,
  value,
  onChange,
  role = "radiogroup",
}: {
  label: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  role?: "radiogroup" | "tablist";
}) {
  const item = role === "tablist" ? "tab" : "radio";
  return (
    <div role={role} aria-label={label} className="inline-flex rounded-sm bg-slate p-1">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button
            key={String(o.value)}
            type="button"
            role={item}
            aria-checked={item === "radio" ? on : undefined}
            aria-selected={item === "tab" ? on : undefined}
            onClick={() => onChange(o.value)}
            className={`min-h-9 rounded-[6px] px-3.5 text-s font-bold ${on ? "bg-lime text-night" : "text-muted hover:text-fg"}`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
