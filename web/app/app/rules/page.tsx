"use client";

import { ArrowRight, Plus } from "lucide-react";
import Link from "next/link";
import { useConnection } from "wagmi";
import { RuleStatusLabel, ruleState } from "@/components/app/RuleStatus";
import { RuleSummary } from "@/components/app/RuleSummary";
import { LoadError, Loading, Message, PageTitle, RequireWallet } from "@/components/app/States";
import { ButtonLink } from "@/components/ui/Button";
import { tokenByAddress } from "@/config/contracts";
import { useProtocols, useRules } from "@/hooks/useSentra";
import { formatAmount } from "@/lib/format";

export default function RulesPage() {
  return (
    <>
      <PageTitle
        title="Your protection"
        action={
          <ButtonLink href="/app/protect">
            <Plus size={20} aria-hidden /> Add protection
          </ButtonLink>
        }
      >
        What Sentra watches for, and what it does when something goes wrong.
      </PageTitle>
      <RequireWallet purpose="Connect your wallet to see the protection you've set up.">
        <RuleList />
      </RequireWallet>
    </>
  );
}

function RuleList() {
  const { address } = useConnection();
  const rules = useRules(address);
  const protocols = useProtocols();
  if (rules.isLoading) return <Loading what="Getting your protection" />;
  if (rules.error) return <LoadError error={rules.error} />;
  if (!rules.data?.length) {
    return (
      <Message title="You haven't set up any protection yet." action={<ButtonLink href="/app/protect">Protect my funds</ButtonLink>}>
        It takes about a minute. You choose what Sentra watches for, and where your money goes if something goes wrong.
      </Message>
    );
  }
  const on = rules.data.filter((r) => ["active", "pending", "unknown"].includes(ruleState(r)));
  const off = rules.data.filter((r) => ["inactive", "expired"].includes(ruleState(r)));
  return (
    <div className="grid gap-14">
      {on.length > 0 && (
        <ul className="grid gap-3">
          {on.map((rule) => {
            const token = tokenByAddress(rule.token);
            return (
              <li key={rule.id.toString()}>
                <Link href={`/app/rules/${rule.id}`} className="group block rounded-lg bg-mint p-6 no-underline md:p-8">
                  <RuleStatusLabel rule={rule} />
                  <div className="mt-4">
                    <RuleSummary rule={rule} protocols={protocols.data} size="l" />
                  </div>
                  <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
                    <p>
                      If it happened now:{" "}
                      <strong className="tabular">
                        {formatAmount(rule.protectedAmount, token?.decimals ?? 18, token?.precision)} {token?.symbol}
                      </strong>
                    </p>
                    <span className="inline-flex items-center gap-1 font-bold text-forest group-hover:underline">
                      Manage <ArrowRight size={18} aria-hidden />
                    </span>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {off.length > 0 && (
        <section>
          <h2 className="text-l font-bold">Turned off</h2>
          <ul className="mt-5 grid gap-6">
            {off.map((rule) => (
              <li key={rule.id.toString()}>
                <Link href={`/app/rules/${rule.id}`} className="block rounded-md no-underline hover:underline">
                  <RuleStatusLabel rule={rule} />
                  <div className="mt-2">
                    <RuleSummary rule={rule} protocols={protocols.data} on="muted" />
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
