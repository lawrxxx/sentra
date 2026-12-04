import type { ReactNode } from "react";

function Slot({ value, placeholder, muted }: { value?: ReactNode; placeholder: string; muted: boolean }) {
  if (value) {
    return <strong className={`font-bold ${muted ? "" : "text-forest"}`}>{value}</strong>;
  }
  return <span className="text-muted underline decoration-dotted decoration-2 underline-offset-4">{placeholder}</span>;
}

/**
 * A protection rule in plain words. While setting up, the sentence fills in as choices are made,
 * so people always read exactly what they're agreeing to.
 */
export function RuleSentence({
  protocol,
  trigger,
  share,
  token,
  destination,
  size = "m",
  muted = false,
}: {
  protocol?: ReactNode;
  trigger?: ReactNode;
  share?: ReactNode;
  token?: ReactNode;
  destination?: ReactNode;
  size?: "m" | "l";
  /** For protection that's off. */
  muted?: boolean;
}) {
  return (
    <p className={size === "l" ? "display text-l leading-[1.4]!" : "leading-[1.6]"}>
      If <Slot value={protocol} placeholder="a protocol" muted={muted} /> <Slot value={trigger} placeholder="runs into trouble" muted={muted} />,
      Sentra moves <Slot value={share} placeholder="some" muted={muted} /> of your <Slot value={token} placeholder="money" muted={muted} /> to{" "}
      <Slot value={destination} placeholder="somewhere safe" muted={muted} />.
    </p>
  );
}
