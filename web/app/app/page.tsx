"use client";

import Link from "next/link";
import { useConnection } from "wagmi";
import { StageLabel } from "@/components/app/IncidentStage";
import { protocolName, RuleSummary } from "@/components/app/RuleSummary";
import { ruleState } from "@/components/app/RuleStatus";
import { LoadError, Loading, Mark, Message, RequireWallet } from "@/components/app/States";
import { ButtonLink } from "@/components/ui/Button";
import { tokenByAddress } from "@/config/contracts";
import { useBalances, useIncidents, useProtocols, useRules } from "@/hooks/useSentra";
import { formatAmount, formatDuration, timeAgo } from "@/lib/format";
import { kindLabel, maskPhrase } from "@/lib/language";

export default function Dashboard() {
  return (
    <RequireWallet purpose="Sentra shows the funds and rules that belong to your wallet.">
      <Overview />
    </RequireWallet>
  );
}

function Overview() {
  const { address } = useConnection();
  const balances = useBalances(address);
  const rules = useRules(address);
  const protocols = useProtocols();
  const incidents = useIncidents(address);

  if (balances.isLoading || rules.isLoading) return <Loading what="Reading your vault on Base Sepolia" />;
  if (balances.error) return <LoadError error={balances.error} />;
  if (rules.error) return <LoadError error={rules.error} />;

  const all = rules.data ?? [];
  const armed = all.filter((r) => ["active", "pending", "unknown"].includes(ruleState(r)));
  const confirmed = armed.filter((r) => ruleState(r) === "active");
  const pending = armed.filter((r) => ruleState(r) === "pending");
  const coveredTokens = new Set(armed.map((r) => r.token.toLowerCase()));
  const rows = (balances.data ?? []).map((b) => ({
    ...b,
    covered: coveredTokens.has(b.token.address.toLowerCase()) ? b.active : 0n,
  }));
  const hasFunds = rows.some((r) => r.active > 0n || r.safe > 0n);
  const watched = [...new Set(armed.map((r) => r.protocolId.toLowerCase()))];

  const status =
    confirmed.length > 0
      ? { tone: "guard" as const, title: "Protection active", body: `Watching ${watched.length} protocol${watched.length === 1 ? "" : "s"} with ${armed.length} rule${armed.length === 1 ? "" : "s"}.` }
      : pending.length > 0
        ? { tone: "ink" as const, title: "Protection pending", body: "Your rule is saved. Waiting for Sentra's monitor to confirm it is watching." }
        : armed.length > 0
          ? { tone: "ink" as const, title: "Protection status unavailable", body: "Your rules are saved, but Sentra couldn't reach Reactive Lasna to confirm the monitor." }
          : { tone: "ash" as const, title: "Protection off", body: "You have no active protection rules." };

  const recent = (incidents.data ?? []).slice(0, 4);

  return (
    <div className="grid gap-16 md:gap-20">
      {/* Headline */}
      <section className="grid gap-10 md:grid-cols-[minmax(0,6fr)_minmax(0,4fr)] md:items-end">
        <div>
          <p className="font-bold">Protected now</p>
          <div className="mt-2 grid gap-1">
            {rows.filter((r, i) => i === 0 || r.covered > 0n).map((r, i) => (
              <p key={r.token.symbol} className={`font-bold ${i === 0 ? "text-xl" : "text-l"}`}>
                {formatAmount(r.covered, r.token.decimals, r.token.precision)}{" "}
                <span className={i === 0 ? "text-l" : ""}>{r.token.symbol}</span>
              </p>
            ))}
          </div>
          <p className="mt-4 text-s text-ash">
            Active funds covered by at least one armed rule. Safe balance:{" "}
            {rows.map((r) => `${formatAmount(r.safe, r.token.decimals, r.token.precision)} ${r.token.symbol}`).join(" · ")}
          </p>
        </div>
        <div>
          <p className={`flex items-center gap-2 text-l font-bold ${status.tone === "guard" ? "text-guard" : status.tone === "ash" ? "text-ash" : ""}`}>
            <Mark tone={status.tone} /> {status.title}
          </p>
          <p className="mt-2 text-ash">{status.body}</p>
          <div className="mt-6">
            <ButtonLink href="/app/protect" variant="guard">
              Create a protection rule
            </ButtonLink>
          </div>
        </div>
      </section>

      {!hasFunds && (
        <Message
          title="Start by adding funds to your vault."
          action={<ButtonLink href="/app/vault">Go to your vault</ButtonLink>}
        >
          Protection rules cover funds held in your Sentra vault. Claim free test tokens, then deposit them.
        </Message>
      )}

      {/* What would happen */}
      <section>
        <h2 className="text-l font-bold">If risk appears</h2>
        {armed.length === 0 ? (
          <p className="mt-4 max-w-xl text-ash">
            Nothing would happen yet. Create a rule to tell Sentra what to watch and what to do.
          </p>
        ) : (
          <ul className="mt-6 grid gap-4">
            {armed.slice(0, 4).map((rule) => {
              const token = tokenByAddress(rule.token);
              return (
                <li key={rule.id.toString()} className="bg-mist px-6 py-5">
                  <RuleSummary rule={rule} protocols={protocols.data} />
                  <p className="mt-3 text-s text-ash">
                    Right now that would move{" "}
                    <strong className="text-ink">
                      {formatAmount(rule.protectedAmount, token?.decimals ?? 18, token?.precision)} {token?.symbol}
                    </strong>
                    .{" "}
                    <Link href={`/app/rules/${rule.id}`} className="text-ink">
                      Rule {rule.id.toString()}
                    </Link>
                  </p>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Watching */}
      <section className="grid gap-12 md:grid-cols-2 md:gap-16">
        <div>
          <h2 className="text-l font-bold">What Sentra is watching</h2>
          {watched.length === 0 ? (
            <p className="mt-4 text-ash">No protocols yet.</p>
          ) : (
            <ul className="mt-6 grid gap-5">
              {watched.map((id) => {
                const p = protocols.data?.find((x) => x.id.toLowerCase() === id);
                const mask = armed.filter((r) => r.protocolId.toLowerCase() === id).reduce((m, r) => m | r.triggerMask, 0);
                return (
                  <li key={id}>
                    <p className="font-bold">{protocolName(protocols.data, id)}</p>
                    <p className="text-s text-ash">Watching for when it {maskPhrase(mask)}.</p>
                    {p && (
                      <p className="mt-1 text-s">
                        {p.status === 2 ? (
                          <strong>
                            At risk: {kindLabel(p.lastKind).toLowerCase()} {timeAgo(p.lastSignalAt)}
                          </strong>
                        ) : (
                          "Operating normally"
                        )}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div>
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-l font-bold">Recent activity</h2>
            <Link href="/app/activity" className="text-s font-bold">
              All activity
            </Link>
          </div>
          {incidents.isLoading ? (
            <Loading what="Checking all three networks" />
          ) : recent.length === 0 ? (
            <p className="mt-4 text-ash">No risk events have affected your rules.</p>
          ) : (
            <ul className="mt-6 grid gap-5">
              {recent.map((inc) => {
                const token = tokenByAddress(inc.rule.token);
                return (
                  <li key={`${inc.eventId}-${inc.rule.id}`}>
                    <Link href={`/app/incidents/${inc.eventId}?rule=${inc.rule.id}`} className="block no-underline hover:underline">
                      <StageLabel stage={inc.stage} />
                      <span className="block text-s">
                        {protocolName(protocols.data, inc.signal.protocolId)}: {kindLabel(inc.signal.kind).toLowerCase()} ·{" "}
                        {timeAgo(inc.signal.timestamp)}
                      </span>
                      {inc.stage === "completed" && inc.execution && (
                        <span className="block text-s text-ash">
                          {formatAmount(inc.execution.amount, token?.decimals ?? 18, token?.precision)} {token?.symbol} moved{" "}
                          {formatDuration(inc.execution.latency)} after the event
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
