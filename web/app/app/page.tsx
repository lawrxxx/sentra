"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { useConnection } from "wagmi";
import { NEEDS_ATTENTION, STAGE_COPY, StageLabel } from "@/components/app/IncidentStage";
import { protocolName, RuleSummary } from "@/components/app/RuleSummary";
import { RuleStatusLabel, ruleState } from "@/components/app/RuleStatus";
import { LoadError, Loading, RequireWallet, StatusIcon } from "@/components/app/States";
import { ButtonLink } from "@/components/ui/Button";
import { tokenByAddress } from "@/config/contracts";
import { useBalances, useIncidents, useProtocols, useRules, type Incident } from "@/hooks/useSentra";
import { formatAmount, formatDuration, timeAgo } from "@/lib/format";
import { kindPast } from "@/lib/language";

export default function Dashboard() {
  return (
    <RequireWallet purpose="Connect your wallet to see your money and how it's protected.">
      <Home />
    </RequireWallet>
  );
}

function names(list: string[]) {
  if (list.length <= 1) return list[0] ?? "";
  return `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}`;
}

function Home() {
  const { address } = useConnection();
  const balances = useBalances(address);
  const rules = useRules(address);
  const protocols = useProtocols();
  const incidents = useIncidents(address);

  if (balances.isLoading || rules.isLoading) return <Loading what="Getting your latest balances" rows={4} />;
  if (balances.error) return <LoadError error={balances.error} />;
  if (rules.error) return <LoadError error={rules.error} />;

  const all = rules.data ?? [];
  const on = all.filter((r) => ["active", "pending", "unknown"].includes(ruleState(r)));
  const watching = on.filter((r) => ruleState(r) === "active");
  const pending = on.filter((r) => ruleState(r) !== "active");
  const coveredTokens = new Set(on.map((r) => r.token.toLowerCase()));
  const rows = (balances.data ?? []).map((b) => ({
    ...b,
    covered: coveredTokens.has(b.token.address.toLowerCase()) ? b.active : 0n,
  }));
  const hasFunds = rows.some((r) => r.active > 0n || r.safe > 0n);
  const watchedNames = [...new Set(on.map((r) => protocolName(protocols.data, r.protocolId)))];
  const primary = rows[0];
  const extra = rows.slice(1).filter((r) => r.covered > 0n);
  const safeTotal = rows.filter((r) => r.safe > 0n);

  const status =
    watching.length > 0
      ? { tone: "good" as const, title: "Sentra is watching.", body: `Keeping an eye on ${names(watchedNames)} for you.`, surface: "bg-fern" }
      : pending.length > 0
        ? { tone: "working" as const, title: "Almost ready.", body: "Your protection is saved. Sentra is getting ready to watch. This usually takes a minute or two.", surface: "bg-mint" }
        : { tone: "quiet" as const, title: "Protection is off.", body: "Set up protection and Sentra will keep an eye on things for you.", surface: "bg-mint" };

  // Things that need a look, most important first.
  const list = incidents.data ?? [];
  const attention: { key: string; tone: "attention" | "working"; title: string; body: string; href: string; cta: string }[] = [
    ...list
      .filter((i) => NEEDS_ATTENTION.includes(i.stage))
      .slice(0, 3)
      .map((i) => ({
        key: `a-${i.eventId}-${i.rule.id}`,
        tone: "attention" as const,
        title: STAGE_COPY[i.stage].label,
        body: `${protocolName(protocols.data, i.signal.protocolId)} ${kindPast(i.signal.kind)} ${timeAgo(i.signal.timestamp)}. You can still move your money to safety yourself.`,
        href: `/app/incidents/${i.eventId}?rule=${i.rule.id}`,
        cta: "Take a look",
      })),
    ...list
      .filter((i) => ["detected", "submitted", "received"].includes(i.stage))
      .slice(0, 2)
      .map((i) => ({
        key: `w-${i.eventId}-${i.rule.id}`,
        tone: "working" as const,
        title: STAGE_COPY[i.stage].label,
        body: `${protocolName(protocols.data, i.signal.protocolId)} ${kindPast(i.signal.kind)}. ${STAGE_COPY[i.stage].body}`,
        href: `/app/incidents/${i.eventId}?rule=${i.rule.id}`,
        cta: "Follow along",
      })),
  ];
  if (!hasFunds) {
    attention.push({
      key: "funds",
      tone: "working",
      title: "Add some money to get started",
      body: "Protection covers money you keep in Sentra. Grab free test tokens, then add them.",
      href: rows.some((r) => r.wallet > 0n) ? "/app/vault" : "/app/testnet",
      cta: rows.some((r) => r.wallet > 0n) ? "Add money" : "Get test tokens",
    });
  } else if (on.length > 0 && rows.every((r) => r.covered === 0n)) {
    attention.push({
      key: "uncovered",
      tone: "working",
      title: "Your protection has nothing to move",
      body: "Your money is all in your safe balance or a token your protection doesn't cover.",
      href: "/app/vault",
      cta: "See your money",
    });
  }

  return (
    <div className="grid gap-14 md:gap-20">
      {/* At a glance */}
      <section className="grid gap-6 md:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] md:items-stretch md:gap-8">
        <div className="flex flex-col justify-end py-2">
          <p className="text-stone">Your protected money</p>
          {primary && (
            <p className="mt-1 text-xl font-bold tabular">
              {formatAmount(primary.covered, primary.token.decimals, primary.token.precision)}
              <span className="ml-3 text-l">{primary.token.symbol}</span>
            </p>
          )}
          {extra.map((r) => (
            <p key={r.token.symbol} className="mt-1 text-l font-bold tabular">
              + {formatAmount(r.covered, r.token.decimals, r.token.precision)} {r.token.symbol}
            </p>
          ))}
          {safeTotal.length > 0 && (
            <p className="mt-4 text-stone">
              Plus{" "}
              {safeTotal.map((r) => `${formatAmount(r.safe, r.token.decimals, r.token.precision)} ${r.token.symbol}`).join(" and ")} set
              aside in your safe balance.
            </p>
          )}
        </div>
        <div className={`flex flex-col justify-between gap-8 rounded-lg p-6 md:p-8 ${status.surface}`}>
          <div>
            <StatusIcon tone={status.tone} size="l" />
            <p className="mt-4 text-l font-bold">{status.title}</p>
            <p className="mt-2">{status.body}</p>
          </div>
          <div>
            <ButtonLink href="/app/protect">{on.length ? "Add more protection" : "Protect my funds"}</ButtonLink>
          </div>
        </div>
      </section>

      {/* Attention */}
      <section aria-labelledby="attention">
        <h2 id="attention" className="sr-only">
          Needs your attention
        </h2>
        {attention.length === 0 ? (
          <p className="inline-flex items-center gap-3 rounded-md bg-mint px-5 py-4 font-bold">
            <StatusIcon tone="good" /> Nothing needs your attention right now.
          </p>
        ) : (
          <ul className="grid gap-3">
            {attention.map((a) => (
              <li key={a.key}>
                <Link
                  href={a.href}
                  className="grid gap-3 rounded-lg bg-mint px-5 py-5 no-underline hover:bg-fern md:grid-cols-[auto_1fr_auto] md:items-center md:gap-5 md:px-6"
                >
                  <StatusIcon tone={a.tone} />
                  <span>
                    <span className="block font-bold">{a.title}</span>
                    <span className="block">{a.body}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-bold text-forest">
                    {a.cta} <ArrowRight size={18} aria-hidden />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Protection */}
      <section>
        <Heading title="Your protection" href={all.length ? "/app/rules" : undefined} link="See all" />
        {on.length === 0 ? (
          <div className="mt-5 rounded-lg bg-mint px-6 py-8 md:px-8">
            <p className="text-l font-bold">Let&apos;s get your funds protected.</p>
            <p className="mt-2 max-w-lg">Tell Sentra what to watch for and where your money should go. It takes about a minute.</p>
            <div className="mt-6">
              <ButtonLink href="/app/protect">Set up protection</ButtonLink>
            </div>
          </div>
        ) : (
          <ul className="mt-5 grid gap-3">
            {on.slice(0, 3).map((rule) => {
              const token = tokenByAddress(rule.token);
              return (
                <li key={rule.id.toString()}>
                  <Link
                    href={`/app/rules/${rule.id}`}
                    className="grid gap-4 rounded-lg px-1 py-4 no-underline hover:bg-mint md:grid-cols-[minmax(0,3fr)_minmax(0,1fr)] md:gap-10 md:px-5"
                  >
                    <RuleSummary rule={rule} protocols={protocols.data} />
                    <span className="text-s">
                      <RuleStatusLabel rule={rule} />
                      <span className="mt-1.5 block text-stone">
                        Would move {formatAmount(rule.protectedAmount, token?.decimals ?? 18, token?.precision)} {token?.symbol} right now
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Money and activity */}
      <section className="grid gap-14 md:grid-cols-2 md:gap-16">
        <div>
          <Heading title="Your money" href="/app/vault" link="Manage" />
          <ul className="mt-5 grid gap-5">
            {rows.filter((r, i) => i === 0 || r.active > 0n || r.safe > 0n || r.wallet > 0n).map((r) => (
              <li key={r.token.symbol}>
                <p className="font-bold">{r.token.symbol}</p>
                <dl className="mt-1.5 grid grid-cols-3 gap-3 text-s">
                  <Figure label="Main" value={formatAmount(r.active, r.token.decimals, r.token.precision)} />
                  <Figure label="Safe" value={formatAmount(r.safe, r.token.decimals, r.token.precision)} />
                  <Figure label="In wallet" value={formatAmount(r.wallet, r.token.decimals, r.token.precision)} />
                </dl>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <Heading title="Latest activity" href="/app/activity" link="See all" />
          {incidents.isLoading ? (
            <div className="mt-5">
              <Loading what="Checking for news" rows={2} />
            </div>
          ) : list.length === 0 ? (
            <p className="mt-5 text-stone">All quiet so far. If Sentra ever has to step in, you&apos;ll see it here.</p>
          ) : (
            <ul className="mt-5 grid gap-5">
              {list.slice(0, 3).map((inc) => (
                <ActivityItem key={`${inc.eventId}-${inc.rule.id}`} inc={inc} name={protocolName(protocols.data, inc.signal.protocolId)} />
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}

function Heading({ title, href, link }: { title: string; href?: string; link: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <h2 className="text-l font-bold">{title}</h2>
      {href && (
        <Link href={href} className="inline-flex items-center gap-1 font-bold text-forest no-underline hover:underline">
          {link} <ArrowRight size={18} aria-hidden />
        </Link>
      )}
    </div>
  );
}

function Figure({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="rounded-md bg-mint px-3 py-2.5">
      <dt className="text-stone">{label}</dt>
      <dd className="font-bold tabular">{value}</dd>
    </div>
  );
}

function ActivityItem({ inc, name }: { inc: Incident; name: string }) {
  const token = tokenByAddress(inc.rule.token);
  return (
    <li>
      <Link href={`/app/incidents/${inc.eventId}?rule=${inc.rule.id}`} className="block no-underline hover:underline">
        <StageLabel stage={inc.stage} />
        <span className="mt-1 block pl-[2.125rem] text-s">
          {name} {kindPast(inc.signal.kind)} · {timeAgo(inc.signal.timestamp)}
          {inc.stage === "completed" && inc.execution && token && (
            <span className="block text-stone">
              {formatAmount(inc.execution.amount, token.decimals, token.precision)} {token.symbol} moved in{" "}
              {formatDuration(inc.execution.latency)}
            </span>
          )}
        </span>
      </Link>
    </li>
  );
}
