import { ArrowRight, Eye, Landmark, MoveRight, Siren } from "lucide-react";
import type { ReactNode } from "react";
import { tokenByAddress } from "@/config/contracts";
import type { ProtocolInfo, Rule } from "@/hooks/useSentra";
import { formatAmount, percent, shortAddress } from "@/lib/format";
import { maskPhrase } from "@/lib/language";

export function protocolName(protocols: ProtocolInfo[] | undefined, id: string) {
  return protocols?.find((p) => p.id.toLowerCase() === id.toLowerCase())?.name ?? "a protocol";
}

export function destinationPhrase(rule: Pick<Rule, "destKind" | "destination">) {
  if (rule.destKind === 0) return "your safe balance";
  if (rule.destKind === 1) return "your wallet";
  return shortAddress(rule.destination);
}

export function sharePhrase(rule: Pick<Rule, "shareBps" | "maxAmount" | "token">) {
  const token = tokenByAddress(rule.token);
  const share = percent(rule.shareBps);
  if (rule.maxAmount > 0n && token) return `${share} (up to ${formatAmount(rule.maxAmount, token.decimals, token.precision)})`;
  return share;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export type FlowParts = {
  protocol?: ReactNode;
  trigger?: ReactNode;
  share?: ReactNode;
  token?: ReactNode;
  destination?: ReactNode;
};

/**
 * A protection as four plain steps: what Sentra watches, what sets it off, what it does, and
 * where the money ends up. The destination carries the green tint: that's where money is safe.
 */
export function ProtectionFlow({
  parts,
  layout = "row",
  stacked = false,
  muted = false,
}: {
  parts: FlowParts;
  /** row: four across on wider screens. grid: two by two, for narrower columns. */
  layout?: "row" | "grid";
  stacked?: boolean;
  muted?: boolean;
}) {
  const row = !stacked && layout === "row";
  const cells = [
    { icon: Eye, label: "Watching", value: parts.protocol, empty: "Pick a protocol" },
    { icon: Siren, label: "If it", value: parts.trigger, empty: "Pick what to watch for" },
    {
      icon: MoveRight,
      label: "Sentra moves",
      value: parts.share !== undefined && parts.token ? (
        <>
          {typeof parts.share === "string" ? cap(parts.share) : parts.share} of your {parts.token}
        </>
      ) : undefined,
      empty: "Choose how much",
    },
    { icon: Landmark, label: "To", value: parts.destination, empty: "Choose where", end: true },
  ];
  return (
    <ol className={`grid gap-1 ${stacked ? "" : row ? "md:grid-cols-4" : "sm:grid-cols-2"}`}>
      {cells.map(({ icon: Icon, label, value, empty, end }, i) => (
        <li
          key={label}
          className={`relative flex items-start gap-3 rounded-sm px-3.5 py-3 ${end && value && !muted ? "bg-limewash" : "bg-night"} ${
            row ? "md:flex-col md:gap-2.5 md:px-4 md:py-4" : ""
          }`}
        >
          <Icon size={18} aria-hidden className={`mt-0.5 shrink-0 ${value && !muted ? "text-lime" : "text-muted"}`} />
          <span className="min-w-0">
            <span className="block text-s text-muted">{label}</span>
            <span className={`block ${value ? "font-bold" : "text-muted"}`}>{value ?? empty}</span>
          </span>
          {row && i < cells.length - 1 && (
            <span
              aria-hidden
              className={`absolute -right-3 top-1/2 z-10 hidden h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full bg-navy text-muted md:flex`}
            >
              <ArrowRight size={12} strokeWidth={2.5} />
            </span>
          )}
        </li>
      ))}
    </ol>
  );
}

export function ruleParts(rule: Rule, protocols?: ProtocolInfo[]): FlowParts {
  const token = tokenByAddress(rule.token);
  return {
    protocol: protocolName(protocols, rule.protocolId),
    trigger: maskPhrase(rule.triggerMask),
    share: sharePhrase(rule),
    token: token?.symbol ?? "tokens",
    destination: cap(destinationPhrase(rule)),
  };
}
