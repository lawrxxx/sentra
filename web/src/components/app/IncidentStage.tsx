import type { Incident, Stage } from "@/hooks/useSentra";
import { REASONS } from "@/lib/language";
import { Mark } from "./States";

export const STAGE_COPY: Record<Stage, { label: string; tone: "guard" | "ink" | "ash"; body: string }> = {
  detected: {
    label: "Risk detected",
    tone: "ink",
    body: "The protocol raised a risk signal. Waiting for Sentra's monitor to act on it. Your funds have not moved yet.",
  },
  submitted: {
    label: "Protection action submitted",
    tone: "ink",
    body: "Sentra's monitor requested your protection action. Waiting for it to reach your vault. Your funds have not moved yet.",
  },
  received: {
    label: "Protection action received",
    tone: "ink",
    body: "Your vault received a protection action for this event, but has not processed your rule yet.",
  },
  completed: { label: "Funds moved", tone: "guard", body: "Your vault moved the funds as your rule describes." },
  failed: {
    label: "Action failed",
    tone: "ink",
    body: "The protection action reached your vault but could not be completed. Your funds stayed in your active balance.",
  },
  recovered: { label: "Recovered", tone: "guard", body: "You moved the funds to your safe balance after the action failed." },
  skipped: { label: "Not applied", tone: "ash", body: "Your vault received the action but your rule did not apply." },
  missed: {
    label: "Did not arrive in time",
    tone: "ink",
    body: "No protection action for this rule reached your vault within the allowed time window. Your funds were not moved by Sentra.",
  },
};

export function stageExplanation(incident: Incident) {
  const base = STAGE_COPY[incident.stage].body;
  if ((incident.stage === "failed" || incident.stage === "skipped") && incident.execution) {
    const r = REASONS[incident.execution.reason];
    return r ? `${r.title}. ${r.explanation}` : base;
  }
  if (incident.stage === "missed" && incident.dispatch && incident.dispatch.matchedRules === 0) {
    return "Sentra's monitor saw this event but was not yet watching for your rule, so no protection action was sent. Your funds were not moved.";
  }
  return base;
}

export function StageLabel({ stage }: { stage: Stage }) {
  const c = STAGE_COPY[stage];
  return (
    <span className={`inline-flex items-center gap-2 font-bold ${c.tone === "guard" ? "text-guard" : c.tone === "ash" ? "text-ash" : ""}`}>
      <Mark tone={c.tone} /> {c.label}
    </span>
  );
}
