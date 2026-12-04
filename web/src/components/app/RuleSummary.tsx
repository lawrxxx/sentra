"use client";

import { RuleSentence } from "@/components/ui/RuleSentence";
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

export function RuleSummary({
  rule,
  protocols,
  size = "m",
  on = "light",
}: {
  rule: Rule;
  protocols?: ProtocolInfo[];
  size?: "m" | "l";
  on?: "light" | "fern" | "muted";
}) {
  const token = tokenByAddress(rule.token);
  return (
    <RuleSentence
      size={size}
      on={on}
      protocol={protocolName(protocols, rule.protocolId)}
      trigger={maskPhrase(rule.triggerMask)}
      share={sharePhrase(rule)}
      token={token?.symbol ?? "tokens"}
      destination={destinationPhrase(rule)}
    />
  );
}
