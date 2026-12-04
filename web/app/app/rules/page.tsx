"use client";

import Link from "next/link";
import { useConnection } from "wagmi";
import { RuleStatusLabel, ruleState } from "@/components/app/RuleStatus";
import { RuleSummary } from "@/components/app/RuleSummary";
import { LoadError, Loading, Message, PageTitle, RequireWallet } from "@/components/app/States";
import { ButtonLink } from "@/components/ui/Button";
import { tokenByAddress } from "@/config/contracts";
import { useProtocols, useRules } from "@/hooks/useSentra";
import { formatAmount, formatDate } from "@/lib/format";

export default function RulesPage() {
  return (
    <>
      <PageTitle title="Protection rules" action={<ButtonLink href="/app/protect" variant="guard">Create a protection rule</ButtonLink>}>
        Every rule you have created, newest first. A rule is <strong className="text-ink">pending</strong> until
        Sentra&apos;s monitor confirms it is watching, then <strong className="text-ink">active</strong>.
      </PageTitle>
      <RequireWallet purpose="Rules belong to the wallet that created them.">
        <RuleList />
      </RequireWallet>
    </>
  );
}

function RuleList() {
  const { address } = useConnection();
  const rules = useRules(address);
  const protocols = useProtocols();
  if (rules.isLoading) return <Loading what="Reading your rules" />;
  if (rules.error) return <LoadError error={rules.error} />;
  if (!rules.data?.length) {
    return (
      <Message title="You haven't created a rule yet." action={<ButtonLink href="/app/protect" variant="guard">Create a protection rule</ButtonLink>}>
        A rule tells Sentra what to watch for and what to do with your funds when it happens.
      </Message>
    );
  }
  const groups = [
    { title: "On", list: rules.data.filter((r) => ["active", "pending", "unknown"].includes(ruleState(r))) },
    { title: "Off", list: rules.data.filter((r) => ["inactive", "expired"].includes(ruleState(r))) },
  ];
  return (
    <div className="grid gap-16">
      {groups.map(
        (g) =>
          g.list.length > 0 && (
            <section key={g.title}>
              <h2 className="sr-only">{g.title}</h2>
              <ul className="grid gap-4">
                {g.list.map((rule) => {
                  const token = tokenByAddress(rule.token);
                  const on = g.title === "On";
                  return (
                    <li key={rule.id.toString()}>
                      <Link
                        href={`/app/rules/${rule.id}`}
                        className={`grid gap-4 px-6 py-6 no-underline md:grid-cols-[minmax(0,7fr)_minmax(0,3fr)] md:gap-10 ${on ? "bg-mist hover:bg-sage" : "hover:bg-mist"}`}
                      >
                        <div className={on ? "" : "text-ash"}>
                          <p className="text-s font-bold">Rule {rule.id.toString()}</p>
                          <div className="mt-2">
                            <RuleSummary rule={rule} protocols={protocols.data} />
                          </div>
                        </div>
                        <div className="text-s">
                          <RuleStatusLabel rule={rule} />
                          <p className="mt-2 text-ash">Created {formatDate(rule.createdAt)}</p>
                          {on && token && (
                            <p className="mt-1">
                              Would move{" "}
                              <strong className="tabular">
                                {formatAmount(rule.protectedAmount, token.decimals, token.precision)} {token.symbol}
                              </strong>
                            </p>
                          )}
                          <p className="mt-1 text-ash">
                            Acted {rule.executionCount} time{rule.executionCount === 1 ? "" : "s"}
                          </p>
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ),
      )}
    </div>
  );
}
