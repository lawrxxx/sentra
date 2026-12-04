// Everyday words for on-chain values. Every user-facing name for a protocol concept lives here,
// so each screen says the same thing the same way.

export const SIGNAL_KINDS = [
  {
    id: 0,
    short: "Emergency mode",
    phrase: "goes into emergency mode",
    past: "went into emergency mode",
    detail: "The team behind it stops normal operation because something is wrong.",
  },
  {
    id: 1,
    short: "Withdrawals paused",
    phrase: "pauses withdrawals",
    past: "paused withdrawals",
    detail: "People suddenly can't take their money out.",
  },
  {
    id: 2,
    short: "Possible hack",
    phrase: "reports a possible hack",
    past: "reported a possible hack",
    detail: "The protocol warns that funds may be under attack.",
  },
] as const;

export function kindLabel(kind: number) {
  return SIGNAL_KINDS[kind]?.short ?? "A warning";
}

export function kindPhrase(kind: number) {
  return SIGNAL_KINDS[kind]?.phrase ?? "raises a warning";
}

export function kindPast(kind: number) {
  return SIGNAL_KINDS[kind]?.past ?? "raised a warning";
}

export function kindsFromMask(mask: number) {
  return SIGNAL_KINDS.filter((k) => (mask & (1 << k.id)) !== 0);
}

export function maskPhrase(mask: number) {
  const phrases = kindsFromMask(mask).map((k) => k.phrase);
  if (phrases.length <= 1) return phrases[0] ?? "runs into trouble";
  return `${phrases.slice(0, -1).join(", ")} or ${phrases[phrases.length - 1]}`;
}

/** Matches SentraVault.Destination. */
export const DESTINATIONS = [
  {
    id: 0,
    short: "Your safe balance",
    phrase: "your safe balance",
    detail: "It stays in Sentra, set aside from anything at risk. You can take it out whenever you like.",
  },
  { id: 1, short: "Back to your wallet", phrase: "your wallet", detail: "It goes straight back to the wallet you're using now." },
  { id: 2, short: "Another wallet", phrase: "another wallet", detail: "Such as a hardware wallet. You'll type in the address." },
] as const;

export function destinationLabel(kind: number) {
  return DESTINATIONS[kind]?.short ?? "Somewhere else";
}

/** Matches SentraVault REASON_* constants. */
export const REASONS: Record<number, { title: string; explanation: string }> = {
  0: { title: "", explanation: "" },
  1: { title: "It didn't match", explanation: "The warning was about a different protocol or a different kind of problem." },
  2: { title: "Protection was off", explanation: "You had turned this protection off before the request arrived." },
  3: { title: "Set up after the problem", explanation: "This protection was set up after the problem started, so it didn't apply." },
  4: { title: "Protection had ended", explanation: "The problem happened after the end date you chose." },
  5: { title: "Nothing to move", explanation: "There was no money in your main balance for this protection to move." },
  6: {
    title: "It arrived too late",
    explanation: "The request reached your vault after the time limit, so the vault turned it down. Your money wasn't moved.",
  },
  7: { title: "The transfer didn't go through", explanation: "Your money couldn't be sent, so it stayed in your main balance." },
  8: { title: "Unknown protection", explanation: "The request mentioned a protection that doesn't exist." },
};

/** Friendly versions of the contracts' error names. */
export const CONTRACT_ERRORS: Record<string, string> = {
  InsufficientBalance: "You don't have enough funds for this action.",
  InsufficientFunds: "You don't have enough funds for this action.",
  ERC20InsufficientBalance: "You don't have enough funds for this action.",
  ERC20InsufficientAllowance: "Sentra needs your permission to use this amount first.",
  ZeroAmount: "Enter an amount above zero.",
  UnsupportedToken: "Sentra doesn't support this token.",
  NotRuleOwner: "Only the wallet that set up this protection can change it.",
  RuleNotActive: "This protection is already off.",
  TooManyRules: "You've reached the most protections Sentra can keep for one wallet.",
  NotRecoverable: "There's nothing to recover for this one.",
  ZeroAddress: "Please enter a wallet address.",
  OutOfRange: "One of the values is outside what Sentra allows.",
  InvalidRule: "Something in this protection isn't valid. Check your choices and try again.",
  FaucetCooldown: "You've claimed this recently. Try again a little later.",
  CooldownActive: "This test protocol had a problem very recently. Try again in a few minutes.",
  NotAtRisk: "This test protocol is already running normally.",
  NotGuardian: "Your wallet isn't allowed to do this.",
  UnknownProtocol: "Sentra doesn't know this protocol.",
};
