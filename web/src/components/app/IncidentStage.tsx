import type { Incident, Stage } from "@/hooks/useSentra";
import { REASONS } from "@/lib/language";
import { StatusIcon, type Tone } from "./States";

export const STAGE_COPY: Record<Stage, { label: string; tone: Tone; body: string }> = {
  detected: {
    label: "Sentra spotted a problem",
    tone: "working",
    body: "Sentra is getting ready to act on it. Your money hasn't moved yet.",
  },
  submitted: {
    label: "Sentra is on it",
    tone: "working",
    body: "Sentra has asked your vault to protect your money. Your money hasn't moved yet.",
  },
  received: {
    label: "Your vault got the request",
    tone: "working",
    body: "Your vault is about to apply your protection. Your money hasn't moved yet.",
  },
  completed: { label: "Your funds were moved successfully", tone: "good", body: "Your vault moved your money just as you asked." },
  failed: {
    label: "We couldn't move your funds",
    tone: "attention",
    body: "The request reached your vault but couldn't be completed. Your money stayed in your main balance.",
  },
  recovered: { label: "You moved your funds to safety", tone: "good", body: "After the automatic move didn't work, you moved the money to your safe balance yourself." },
  skipped: { label: "This protection didn't apply", tone: "quiet", body: "Your vault got the request, but your protection didn't cover this one." },
  missed: {
    label: "Protection didn't arrive in time",
    tone: "attention",
    body: "No request reached your vault in time, so Sentra didn't move your money.",
  },
};

/** Stages that may need the person to do something. */
export const NEEDS_ATTENTION: Stage[] = ["failed", "missed"];

export function stageExplanation(incident: Incident) {
  const base = STAGE_COPY[incident.stage].body;
  if ((incident.stage === "failed" || incident.stage === "skipped") && incident.execution) {
    const r = REASONS[incident.execution.reason];
    return r?.explanation || base;
  }
  if (incident.stage === "missed" && incident.dispatch && incident.dispatch.matchedRules === 0) {
    return "Sentra saw the problem, but wasn't watching for this protection yet, so nothing was sent. Your money wasn't moved.";
  }
  return base;
}

export function StageLabel({ stage }: { stage: Stage }) {
  const c = STAGE_COPY[stage];
  return (
    <span className="inline-flex items-center gap-2.5 font-bold">
      <StatusIcon tone={c.tone} /> {c.label}
    </span>
  );
}
