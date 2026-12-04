import type { Rule } from "@/hooks/useSentra";
import { StatusText, type Tone } from "@/components/ui/Status";

export type RuleState = "active" | "pending" | "inactive" | "unknown" | "expired";

export function ruleState(rule: Rule, now = Date.now() / 1000): RuleState {
  if (rule.status !== 1) return "inactive";
  if (rule.expiresAt && rule.expiresAt < now) return "expired";
  if (rule.tracked === undefined) return "unknown";
  return rule.tracked ? "active" : "pending";
}

export function isOn(rule: Rule) {
  return ["active", "pending", "unknown"].includes(ruleState(rule));
}

export const RULE_STATE_COPY: Record<RuleState, { label: string; explanation: string; tone: Tone }> = {
  active: { label: "Watching", explanation: "Sentra is keeping an eye on things for this protection.", tone: "good" },
  pending: {
    label: "Getting ready",
    explanation: "Your protection is saved. Sentra is getting ready to watch, which usually takes a minute or two.",
    tone: "working",
  },
  inactive: { label: "Off", explanation: "This protection is turned off and won't move anything.", tone: "quiet" },
  expired: { label: "Ended", explanation: "The end date you picked has passed, so this protection won't act any more.", tone: "quiet" },
  unknown: {
    label: "Can't check right now",
    explanation: "Your protection is saved, but we couldn't reach Sentra's watcher to confirm it's ready. We'll keep trying.",
    tone: "working",
  },
};

export function RuleStatusLabel({ rule, withExplanation = false }: { rule: Rule; withExplanation?: boolean }) {
  const c = RULE_STATE_COPY[ruleState(rule)];
  return (
    <span className="block">
      <StatusText tone={c.tone}>{c.label}</StatusText>
      {withExplanation && <span className="mt-1 block text-muted">{c.explanation}</span>}
    </span>
  );
}
