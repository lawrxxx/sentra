import type { Rule } from "@/hooks/useSentra";
import { Mark } from "./States";

export type RuleState = "active" | "pending" | "inactive" | "unknown" | "expired";

export function ruleState(rule: Rule, now = Date.now() / 1000): RuleState {
  if (rule.status !== 1) return "inactive";
  if (rule.expiresAt && rule.expiresAt < now) return "expired";
  if (rule.tracked === undefined) return "unknown";
  return rule.tracked ? "active" : "pending";
}

const copy: Record<RuleState, { label: string; explanation: string; tone: "guard" | "ink" | "ash" }> = {
  active: {
    label: "Active",
    explanation: "Sentra's monitor has confirmed it is watching for this rule.",
    tone: "guard",
  },
  pending: {
    label: "Pending",
    explanation: "Saved in your vault. Waiting for Sentra's monitor to confirm it is watching. This usually takes under a minute.",
    tone: "ink",
  },
  inactive: { label: "Off", explanation: "This rule has been turned off and will not act.", tone: "ash" },
  expired: { label: "Expired", explanation: "The end date on this rule has passed. It will not act on new events.", tone: "ash" },
  unknown: {
    label: "Status unavailable",
    explanation: "Sentra couldn't reach Reactive Lasna to confirm the monitor is watching. The rule itself is saved.",
    tone: "ash",
  },
};

export function RuleStatusLabel({ rule, withExplanation = false }: { rule: Rule; withExplanation?: boolean }) {
  const state = ruleState(rule);
  const c = copy[state];
  return (
    <span className="inline-block">
      <span className={`inline-flex items-center gap-2 font-bold ${c.tone === "guard" ? "text-guard" : c.tone === "ash" ? "text-ash" : ""}`}>
        <Mark tone={c.tone} /> {c.label}
      </span>
      {withExplanation && <span className="mt-1 block text-s text-ash">{c.explanation}</span>}
    </span>
  );
}
