import { Check, CircleAlert, Clock, Eye, Minus, Zap } from "lucide-react";

/**
 * Sentra's status language. Every state has a colour, an icon and a word, so none relies on colour.
 *   good       active protection: Sentra is watching            lime
 *   working    pending: waiting for a confirmation               amber, clock
 *   triggered  a watched event happened, Sentra is acting        amber, filled, lightning
 *   done       protection carried out                            green, check
 *   attention  failed or needs the person                        coral, alert
 *   quiet      off, inactive or informational                    slate, dash
 */
export type Tone = "good" | "working" | "triggered" | "done" | "attention" | "quiet";

const ICONS = { good: Eye, working: Clock, triggered: Zap, done: Check, attention: CircleAlert, quiet: Minus } as const;

export const TONE_FILL: Record<Tone, string> = {
  good: "bg-lime text-night",
  working: "bg-amberwash text-amber",
  triggered: "bg-amber text-night",
  done: "bg-green text-night",
  attention: "bg-coral text-night",
  quiet: "bg-slate text-muted",
};

export const TONE_TEXT: Record<Tone, string> = {
  good: "text-lime",
  working: "text-amber",
  triggered: "text-amber",
  done: "text-green",
  attention: "text-coral",
  quiet: "text-muted",
};

/** A small round status marker. */
export function StatusIcon({ tone, size = "m" }: { tone: Tone; size?: "m" | "l" }) {
  const Icon = ICONS[tone];
  const dims = size === "l" ? "h-10 w-10" : "h-5 w-5";
  return (
    <span aria-hidden className={`inline-flex shrink-0 items-center justify-center rounded-full ${TONE_FILL[tone]} ${dims}`}>
      <Icon size={size === "l" ? 19 : 12} strokeWidth={2.75} />
    </span>
  );
}

/** A status word with its marker, for lists and headers. */
export function StatusText({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-2 text-s font-bold ${TONE_TEXT[tone]}`}>
      <StatusIcon tone={tone} />
      {children}
    </span>
  );
}
