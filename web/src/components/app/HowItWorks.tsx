"use client";

import { ButtonLink } from "@/components/ui/Button";
import { ProtectionFlow } from "./RuleSummary";

/** The shape of a protection, explained with an example. */
export function HowItWorks({ withAction = false }: { withAction?: boolean }) {
  return (
    <section aria-labelledby="how" className="rounded-md bg-navy px-5 py-6 sm:px-6">
      <h2 id="how" className="display text-l">
        How a protection works
      </h2>
      <p className="mt-1 max-w-2xl text-muted">
        Each protection answers four questions. Here&apos;s an example. You choose every part, and you can change or turn it off anytime.
      </p>
      <div className="mt-5">
        <ProtectionFlow parts={{ protocol: "Harbor Lend", trigger: "pauses withdrawals", share: "all", token: "tUSD", destination: "Your safe balance" }} />
      </div>
      <ul className="mt-5 grid gap-x-8 gap-y-2 text-s text-muted sm:grid-cols-3">
        <li>It only reacts to problems that start after you turn it on.</li>
        <li>Money only ever goes to the place you chose.</li>
        <li>It can lower your risk, but it can&apos;t promise money will never be lost.</li>
      </ul>
      {withAction && (
        <div className="mt-6">
          <ButtonLink href="/app/protect">Set up your first protection</ButtonLink>
        </div>
      )}
    </section>
  );
}
