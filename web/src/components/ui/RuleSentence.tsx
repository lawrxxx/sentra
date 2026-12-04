import type { ReactNode } from "react";

type Surface = "light" | "fern" | "muted";

function Slot({ value, placeholder, on }: { value?: ReactNode; placeholder: string; on: Surface }) {
  if (value) {
    return (
      <strong className={`rounded-[6px] px-1.5 font-bold box-decoration-clone ${on === "fern" ? "bg-ivory" : on === "muted" ? "bg-mint" : "bg-fern"}`}>{value}</strong>
    );
  }
  return <span className={`rounded-[6px] px-1.5 box-decoration-clone ${on === "fern" ? "bg-mint text-charcoal" : "bg-ivory text-stone"}`}>{placeholder}</span>;
}

/**
 * A protection rule in plain words. Used everywhere a rule appears, so people always read
 * the same sentence: on the landing page, while setting up (it fills in as they choose),
 * and when managing their protection.
 */
export function RuleSentence({
  protocol,
  trigger,
  share,
  token,
  destination,
  size = "l",
  on = "light",
}: {
  protocol?: ReactNode;
  trigger?: ReactNode;
  share?: ReactNode;
  token?: ReactNode;
  destination?: ReactNode;
  size?: "m" | "l";
  /** The surface the sentence sits on, so highlights stay visible. "muted" is for protection that's off. */
  on?: Surface;
}) {
  return (
    <p className={`${size === "l" ? "text-l" : "text-m"} leading-[1.6]!`}>
      If <Slot value={protocol} placeholder="a protocol" on={on} /> <Slot value={trigger} placeholder="runs into trouble" on={on} />,
      Sentra moves <Slot value={share} placeholder="some" on={on} /> of your <Slot value={token} placeholder="money" on={on} /> to{" "}
      <Slot value={destination} placeholder="somewhere safe" on={on} />.
    </p>
  );
}
