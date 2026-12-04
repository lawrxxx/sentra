import { Check, CircleAlert, Clock, Minus } from "lucide-react";

export type Tone = "good" | "working" | "attention" | "quiet";

/** A small round status marker. Shape and icon carry the meaning as well as colour. */
export function StatusIcon({ tone, size = "m" }: { tone: Tone; size?: "m" | "l" }) {
  const Icon = tone === "good" ? Check : tone === "attention" ? CircleAlert : tone === "working" ? Clock : Minus;
  const colours =
    tone === "good" ? "bg-forest text-card" : tone === "attention" ? "bg-clay text-card" : tone === "working" ? "bg-ink text-card" : "bg-sand text-muted";
  const dims = size === "l" ? "h-9 w-9" : "h-5 w-5";
  return (
    <span aria-hidden className={`inline-flex shrink-0 items-center justify-center rounded-full ${colours} ${dims}`}>
      <Icon size={size === "l" ? 18 : 12} strokeWidth={2.75} />
    </span>
  );
}

/** A status word with its marker, for lists and headers. */
export function StatusText({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-2 text-s font-bold ${tone === "attention" ? "text-clay" : tone === "good" ? "text-forest" : "text-ink"}`}>
      <StatusIcon tone={tone} />
      {children}
    </span>
  );
}
