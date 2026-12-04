"use client";

import { ArrowRight, Plus } from "lucide-react";
import Link from "next/link";
import { useConnection } from "wagmi";
import { isOn, RULE_STATE_COPY, ruleState } from "@/components/app/RuleStatus";
import { HowItWorks } from "@/components/app/HowItWorks";
import { ProtectionFlow, protocolName, ruleParts } from "@/components/app/RuleSummary";
import { LoadError, Loading, PageHeader, SectionHeading, useGate, WalletGate } from "@/components/app/States";
import { ButtonLink } from "@/components/ui/Button";
import { StatusText } from "@/components/ui/Status";
import { tokenByAddress } from "@/config/contracts";
import { useProtocols, useRules, type ProtocolInfo, type Rule } from "@/hooks/useSentra";
import { formatAmount, formatDate } from "@/lib/format";

export default function RulesPage() {
  const gate = useGate();
  return (
    <>
      <PageHeader
        title="Protect"
        action={
          gate === "connected" && (
            <ButtonLink href="/app/protect">
              <Plus size={18} aria-hidden /> Add protection
            </ButtonLink>
          )
        }
      >
        What Sentra watches for you, and what it does if something goes wrong.
      </PageHeader>
      <WalletGate unlocks="Connect your wallet to see and set up your protection." preview={<HowItWorks />}>
        <RuleList />
      </WalletGate>
    </>
  );
}

function RuleList() {
  const { address } = useConnection();
  const rules = useRules(address);
  const protocols = useProtocols();
  if (rules.isLoading) return <Loading what="Getting your protection" />;
  if (rules.error) return <LoadError error={rules.error} />;
  if (!rules.data?.length) return <HowItWorks withAction />;

  const on = rules.data.filter(isOn);
  const off = rules.data.filter((r) => !isOn(r));
  return (
    <div className="grid gap-12">
      {on.length === 0 ? (
        <HowItWorks withAction />
      ) : (
        <ul className="grid gap-3">
          {on.map((rule) => (
            <RuleCard key={rule.id.toString()} rule={rule} protocols={protocols.data} />
          ))}
        </ul>
      )}
      {off.length > 0 && (
        <section>
          <SectionHeading title="Turned off" />
          <ul className="grid gap-1">
            {off.map((rule) => {
              const st = RULE_STATE_COPY[ruleState(rule)];
              const parts = ruleParts(rule, protocols.data);
              return (
                <li key={rule.id.toString()}>
                  <Link
                    href={`/app/rules/${rule.id}`}
                    className="grid gap-1 rounded-sm px-3 py-3 no-underline hover:bg-card sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-4"
                  >
                    <span className="min-w-0">
                      <span className="block font-bold">{parts.protocol}</span>
                      <span className="block text-s text-muted">
                        If it {parts.trigger}. Set up {formatDate(rule.createdAt)}.
                      </span>
                    </span>
                    <StatusText tone={st.tone}>{st.label}</StatusText>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}

function RuleCard({ rule, protocols }: { rule: Rule; protocols?: ProtocolInfo[] }) {
  const token = tokenByAddress(rule.token);
  const st = RULE_STATE_COPY[ruleState(rule)];
  return (
    <li>
      <Link href={`/app/rules/${rule.id}`} className="group block rounded-md bg-card px-4 py-5 no-underline sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 px-1">
          <div>
            <StatusText tone={st.tone}>{st.label}</StatusText>
            <p className="display mt-1.5 text-l">{protocolName(protocols, rule.protocolId)}</p>
          </div>
          <div className="text-right">
            <p className="eyebrow">Covered right now</p>
            <p className="tabular font-bold">
              {formatAmount(rule.protectedAmount, token?.decimals ?? 18, token?.precision)} {token?.symbol}
            </p>
          </div>
        </div>
        <div className="mt-4">
          <ProtectionFlow parts={ruleParts(rule, protocols)} />
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 px-1 text-s">
          <span className="text-muted">{rule.expiresAt ? `Ends ${formatDate(rule.expiresAt)}` : "On until you turn it off"}</span>
          <span className="inline-flex items-center gap-1 font-bold text-forest group-hover:underline">
            Manage <ArrowRight size={15} aria-hidden />
          </span>
        </div>
      </Link>
    </li>
  );
}
