"use client";

import { ArrowRight, Eye, FlaskConical, Lock, ShieldCheck, Wallet } from "lucide-react";
import Link from "next/link";
import { useConnection } from "wagmi";
import { NEEDS_ATTENTION, STAGE_COPY } from "@/components/app/IncidentStage";
import { protocolName } from "@/components/app/RuleSummary";
import { isOn, RULE_STATE_COPY, ruleState } from "@/components/app/RuleStatus";
import { Empty, LoadError, Loading, SectionHeading, TextLink, useGate, WalletGate } from "@/components/app/States";
import { Timeline, useTimeline } from "@/components/app/Timeline";
import { ButtonLink } from "@/components/ui/Button";
import { StatusIcon, StatusText } from "@/components/ui/Status";
import { tokenByAddress } from "@/config/contracts";
import { useBalances, useProtocols, useRules, type TokenBalance } from "@/hooks/useSentra";
import { formatAmount, timeAgo } from "@/lib/format";
import { kindPast, maskPhrase } from "@/lib/language";

export default function HomePage() {
  const gate = useGate();
  return (
    <>
      {gate !== "connected" && (
        <header className="mb-8 max-w-2xl lg:mb-10">
          <h1 className="display text-xl">Welcome to Sentra.</h1>
          <p className="mt-3 text-muted">
            Sentra keeps an eye on the protocols you use. If one runs into trouble, it moves your money somewhere safe,
            the way you asked.
          </p>
        </header>
      )}
      <WalletGate unlocks="Connect your wallet to see your money and how it's protected." preview={<Welcome />}>
        <Home />
      </WalletGate>
    </>
  );
}

function Welcome() {
  const steps = [
    { icon: Wallet, title: "Add money", body: "Move tokens into your Sentra vault. You can take them out anytime." },
    { icon: ShieldCheck, title: "Choose your protection", body: "Pick a protocol to watch, what to watch for, and where your money goes." },
    { icon: Eye, title: "Sentra keeps watch", body: "Around the clock, without you keeping an app open." },
  ];
  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,4fr)]">
      <ol className="grid gap-1 sm:grid-cols-3">
        {steps.map(({ icon: Icon, title, body }, i) => (
          <li key={title} className="rounded-md bg-card px-5 py-5">
            <span className="flex items-center gap-2 text-s text-muted">
              <Icon size={16} aria-hidden className="text-forest" /> Step {i + 1}
            </span>
            <p className="mt-3 font-bold">{title}</p>
            <p className="mt-1 text-s text-muted">{body}</p>
          </li>
        ))}
      </ol>
      <div className="rounded-md bg-leaf px-5 py-5">
        <FlaskConical size={18} aria-hidden className="text-forest" />
        <p className="mt-3 font-bold">New here? Try it first.</p>
        <p className="mt-1 text-s text-muted">Get free test tokens, then cause trouble for a demo protocol and watch Sentra step in.</p>
        <p className="mt-3">
          <TextLink href="/app/testnet">Start the run-through</TextLink>
        </p>
      </div>
    </div>
  );
}

type NextStep = { title: string; body: string; href: string; cta: string; urgent?: boolean };

function Home() {
  const { address } = useConnection();
  const balances = useBalances(address);
  const rules = useRules(address);
  const protocols = useProtocols();
  const timeline = useTimeline(address);

  if (balances.isLoading || rules.isLoading) return <Loading what="Getting your latest balances" rows={4} />;
  if (balances.error) return <LoadError error={balances.error} />;
  if (rules.error) return <LoadError error={rules.error} />;

  const rows = balances.data ?? [];
  const on = (rules.data ?? []).filter(isOn);
  const covered = new Set(on.map((r) => r.token.toLowerCase()));
  const hasFunds = rows.some((r) => r.active > 0n || r.safe > 0n);
  const incidents = timeline.incidents.data ?? [];
  const urgent = incidents.find((i) => NEEDS_ATTENTION.includes(i.stage));
  const live = incidents.find((i) => ["detected", "submitted", "received"].includes(i.stage));

  // The one thing to do next, most important first.
  const next: NextStep | undefined = urgent
    ? {
        urgent: true,
        title: STAGE_COPY[urgent.stage].label,
        body: `${protocolName(protocols.data, urgent.signal.protocolId)} ${kindPast(urgent.signal.kind)} ${timeAgo(urgent.signal.timestamp)}. You can still move your money to safety yourself.`,
        href: `/app/incidents/${urgent.eventId}?rule=${urgent.rule.id}`,
        cta: "Take a look",
      }
    : live
      ? {
          title: "Sentra is stepping in",
          body: `${protocolName(protocols.data, live.signal.protocolId)} ${kindPast(live.signal.kind)}. ${STAGE_COPY[live.stage].body}`,
          href: `/app/incidents/${live.eventId}?rule=${live.rule.id}`,
          cta: "Follow along",
        }
      : !hasFunds
        ? rows.some((r) => r.wallet > 0n)
          ? { title: "Add money to Sentra", body: "Protection covers money you keep in Sentra. Add some from your wallet to get started.", href: "/app/vault", cta: "Add money" }
          : { title: "Get some test tokens", body: "Sentra runs on test networks. Grab free tokens, then add them to Sentra.", href: "/app/testnet", cta: "Get test tokens" }
        : on.length === 0
          ? { title: "Protect your money", body: "Choose a protocol to watch and where your money should go. It takes about a minute.", href: "/app/protect", cta: "Set up protection" }
          : rows.every((r) => !covered.has(r.token.address.toLowerCase()) || r.active === 0n)
            ? { title: "Your protection has nothing to move", body: "Your money is in your safe balance, or in a token your protection doesn't cover.", href: "/app/vault", cta: "See your money" }
            : undefined;

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,7fr)_minmax(19rem,4fr)] lg:gap-x-10 lg:gap-y-12">
      <MoneySummary rows={rows} covered={covered} />

      <section aria-label="Next step">
        {next ? (
          <div className={`on-forest flex h-full flex-col rounded-md px-5 py-5 text-card sm:px-6 sm:py-6 ${next.urgent ? "bg-clay" : "bg-forest"}`}>
            <p className="text-s opacity-80">{next.urgent ? "Needs you" : "Next step"}</p>
            <p className="display mt-1 text-l">{next.title}</p>
            <p className="mt-2 text-s opacity-90">{next.body}</p>
            <div className="mt-auto pt-5">
              <Link
                href={next.href}
                className="inline-flex min-h-11 items-center gap-2 rounded-sm bg-card px-5 font-bold text-ink no-underline hover:bg-leaf"
              >
                {next.cta} <ArrowRight size={18} aria-hidden />
              </Link>
            </div>
          </div>
        ) : (
          <div className="flex h-full flex-col rounded-md bg-card px-5 py-5 sm:px-6 sm:py-6">
            <StatusIcon tone="good" size="l" />
            <p className="display mt-3 text-l">Everything&apos;s in order.</p>
            <p className="mt-1 text-s text-muted">Nothing needs you right now. Sentra will show you here if anything changes.</p>
            <div className="mt-auto pt-5">
              <ButtonLink href="/app/protect" variant="secondary" size="s">
                Add more protection
              </ButtonLink>
            </div>
          </div>
        )}
      </section>

      <section aria-labelledby="watching">
        <SectionHeading id="watching" title="What Sentra is watching" action={on.length > 0 ? <TextLink href="/app/rules">Manage</TextLink> : undefined} />
        {on.length === 0 ? (
          <Empty
            title="Nothing yet"
            action={
              <ButtonLink href="/app/protect" size="s">
                Set up protection
              </ButtonLink>
            }
          >
            Once you set up protection, the protocols Sentra watches for you appear here.
          </Empty>
        ) : (
          <div className="rounded-md bg-card">
            <ul className="p-2">
              {on.slice(0, 4).map((rule) => {
                const token = tokenByAddress(rule.token);
                const st = RULE_STATE_COPY[ruleState(rule)];
                return (
                  <li key={rule.id.toString()}>
                    <Link
                      href={`/app/rules/${rule.id}`}
                      className="grid gap-1 rounded-sm px-3 py-3 no-underline hover:bg-paper sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:gap-4"
                    >
                      <span className="min-w-0">
                        <span className="block font-bold">{protocolName(protocols.data, rule.protocolId)}</span>
                        <span className="block text-s text-muted">
                          If it {maskPhrase(rule.triggerMask)}. Covers {formatAmount(rule.protectedAmount, token?.decimals ?? 18, token?.precision)}{" "}
                          {token?.symbol} right now.
                        </span>
                      </span>
                      <StatusText tone={st.tone}>{st.label}</StatusText>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </section>

      <section aria-labelledby="recent">
        <SectionHeading id="recent" title="Recent activity" action={<TextLink href="/app/activity">See all</TextLink>} />
        {timeline.isLoading ? (
          <Loading what="Checking for news" rows={2} />
        ) : timeline.error ? (
          <LoadError error={timeline.error} />
        ) : !timeline.entries?.length ? (
          <Empty title="All quiet so far">If Sentra ever has to step in, you&apos;ll see it here first.</Empty>
        ) : (
          <Timeline entries={timeline.entries.slice(0, 4)} grouped={false} />
        )}
      </section>
    </div>
  );
}

function MoneySummary({ rows, covered }: { rows: TokenBalance[]; covered: Set<string> }) {
  const primary = rows[0];
  if (!primary) return null;
  const others = rows.slice(1).filter((r) => r.active > 0n || r.safe > 0n);
  const t = primary.token;
  const fmt = (v: bigint) => formatAmount(v, t.decimals, t.precision);
  const total = primary.active + primary.safe;
  const isCovered = covered.has(t.address.toLowerCase());
  const mainShare = total > 0n ? Number((primary.active * 1000n) / total) / 10 : 0;

  return (
    <section aria-label="Your money" className="flex flex-col">
      <p className="eyebrow">Money in Sentra</p>
      <p className="display tabular mt-1 text-xl">
        {fmt(total)} <span className="text-l text-muted">{t.symbol}</span>
      </p>
      {others.map((r) => (
        <p key={r.token.symbol} className="tabular mt-1 font-bold text-muted">
          + {formatAmount(r.active + r.safe, r.token.decimals, r.token.precision)} {r.token.symbol}
        </p>
      ))}

      <div className="mt-6 flex h-2.5 gap-1" aria-hidden>
        {total === 0n ? (
          <span className="block h-full w-full rounded-full bg-sand" />
        ) : (
          <>
            {primary.active > 0n && (
              <span className={`block h-full rounded-full ${isCovered ? "bg-forest" : "bg-muted"}`} style={{ width: `${mainShare}%` }} />
            )}
            {primary.safe > 0n && <span className="block h-full flex-1 rounded-full bg-leaf" />}
          </>
        )}
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-4 sm:max-w-md">
        <div>
          <dt className="flex items-center gap-2 text-s text-muted">
            <span aria-hidden className={`block h-2.5 w-2.5 rounded-full ${isCovered ? "bg-forest" : "bg-muted"}`} /> Main balance
          </dt>
          <dd className="tabular mt-0.5 font-bold">
            {fmt(primary.active)} {t.symbol}
          </dd>
          <dd className="text-s text-muted">{isCovered ? "Protected" : "Not protected yet"}</dd>
        </div>
        <div>
          <dt className="flex items-center gap-2 text-s text-muted">
            <span aria-hidden className="block h-2.5 w-2.5 rounded-full bg-leaf outline-1 -outline-offset-1 outline-forest/30" /> Safe balance
          </dt>
          <dd className="tabular mt-0.5 font-bold">
            {fmt(primary.safe)} {t.symbol}
          </dd>
          <dd className="flex items-center gap-1 text-s text-muted">
            <Lock size={12} aria-hidden /> Set aside
          </dd>
        </div>
      </dl>
      <p className="mt-5">
        <TextLink href="/app/vault">Manage money</TextLink>
      </p>
    </section>
  );
}
