import type { ReactNode } from "react";

function Slot({ value, placeholder, onInk }: { value?: ReactNode; placeholder: string; onInk?: boolean }) {
  if (value) {
    return (
      <strong
        className={`font-bold underline decoration-2 underline-offset-[0.18em] ${onInk ? "decoration-sage" : "decoration-guard"}`}
      >
        {value}
      </strong>
    );
  }
  return <span className={`underline decoration-dotted decoration-2 underline-offset-[0.18em] ${onInk ? "text-sage" : "text-ash"}`}>{placeholder}</span>;
}

/**
 * The plain-language form of a protection rule. Used everywhere a rule is shown so the user always
 * reads the same sentence: on the landing page, in setup (filling in as they choose), and in management.
 */
export function RuleSentence({
  protocol,
  trigger,
  share,
  token,
  destination,
  size = "l",
  onInk = false,
  attempt = true,
}: {
  protocol?: ReactNode;
  trigger?: ReactNode;
  share?: ReactNode;
  token?: ReactNode;
  destination?: ReactNode;
  size?: "m" | "l";
  onInk?: boolean;
  attempt?: boolean;
}) {
  return (
    <p className={size === "l" ? "text-l" : "text-m"}>
      If <Slot value={protocol} placeholder="this protocol" onInk={onInk} />{" "}
      <Slot value={trigger} placeholder="shows this risk" onInk={onInk} />, Sentra will {attempt ? "attempt to move" : "move"}{" "}
      <Slot value={share} placeholder="this much" onInk={onInk} /> of your active{" "}
      <Slot value={token} placeholder="funds" onInk={onInk} /> to <Slot value={destination} placeholder="somewhere safe" onInk={onInk} />.
    </p>
  );
}
