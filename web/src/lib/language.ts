// Everyday-language labels for on-chain values. Keep all user-facing wording for
// protocol concepts here so screens stay consistent.

export const SIGNAL_KINDS = [
  { id: 0, short: "Emergency mode", phrase: "enters emergency mode", past: "entered emergency mode", detail: "The protocol's team or governance declares an emergency and stops normal operation." },
  { id: 1, short: "Withdrawals paused", phrase: "pauses withdrawals", past: "paused withdrawals", detail: "The protocol stops letting people take money out." },
  { id: 2, short: "Suspected exploit", phrase: "reports a suspected exploit", past: "reported a suspected exploit", detail: "The protocol flags that funds may be under attack." },
] as const;

export function kindLabel(kind: number) {
  return SIGNAL_KINDS[kind]?.short ?? `Signal ${kind}`;
}

export function kindPhrase(kind: number) {
  return SIGNAL_KINDS[kind]?.phrase ?? `raises signal ${kind}`;
}

export function kindPast(kind: number) {
  return SIGNAL_KINDS[kind]?.past ?? `raised signal ${kind}`;
}

export function kindsFromMask(mask: number) {
  return SIGNAL_KINDS.filter((k) => (mask & (1 << k.id)) !== 0);
}

export function maskPhrase(mask: number) {
  const phrases = kindsFromMask(mask).map((k) => k.phrase);
  if (phrases.length <= 1) return phrases[0] ?? "raises a risk signal";
  return `${phrases.slice(0, -1).join(", ")} or ${phrases[phrases.length - 1]}`;
}

/** Matches SentraVault.Destination. */
export const DESTINATIONS = [
  { id: 0, short: "Safe balance", phrase: "your safe balance in Sentra", detail: "Funds stay in the vault but are separated from anything at risk. You can withdraw them at any time." },
  { id: 1, short: "Your wallet", phrase: "your wallet", detail: "Funds are sent back to the wallet you are connected with." },
  { id: 2, short: "Another address", phrase: "an address you choose", detail: "Funds are sent to an address you enter, such as a hardware wallet." },
] as const;

export function destinationLabel(kind: number) {
  return DESTINATIONS[kind]?.short ?? "Unknown";
}

/** Matches SentraVault REASON_* constants. */
export const REASONS: Record<number, { title: string; explanation: string }> = {
  0: { title: "", explanation: "" },
  1: { title: "Did not match", explanation: "The event was for a different protocol or type of risk than this rule watches." },
  2: { title: "Rule was off", explanation: "This rule had been turned off before the protection action arrived." },
  3: { title: "Rule created after the event", explanation: "The rule was set up after the risk event happened, so it did not apply." },
  4: { title: "Rule had expired", explanation: "The event happened after the end date set on this rule." },
  5: { title: "Nothing to move", explanation: "There were no active funds covered by this rule when the action arrived." },
  6: { title: "Arrived too late", explanation: "The protection action reached the vault after the allowed time window, so it was refused. Your funds were not moved." },
  7: { title: "Transfer failed", explanation: "The funds could not be sent to the destination. They stayed in your active balance." },
  8: { title: "Unknown rule", explanation: "The protection action named a rule that does not exist." },
};

export const RULE_STATUS = ["None", "Active", "Inactive"] as const;
export const EXEC_STATUS = ["None", "Completed", "Failed", "Skipped", "Recovered"] as const;
