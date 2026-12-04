"use client";

import { useQuery } from "@tanstack/react-query";
import { Check } from "lucide-react";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { getAbiItem, type AbiEvent, type Hex } from "viem";
import { useConnection } from "wagmi";
import { mockRiskProtocolAbi } from "@/abi/MockRiskProtocol";
import { sentraMonitorAbi } from "@/abi/SentraMonitor";
import { sentraVaultAbi } from "@/abi/SentraVault";
import { NEEDS_ATTENTION, STAGE_COPY, stageExplanation } from "@/components/app/IncidentStage";
import { destinationPhrase, protocolName } from "@/components/app/RuleSummary";
import { Empty, LoadError, Loading, PageHeader, SectionHeading, StatusIcon, StatusText, TextLink, WalletGate } from "@/components/app/States";
import { Button, ButtonLink } from "@/components/ui/Button";
import { ExternalTx } from "@/components/ui/ExternalTx";
import { TxStatus } from "@/components/ui/TxStatus";
import { addressUrl, networks, originChain, reactiveChain, vaultChain, type SupportedChainId } from "@/config/chains";
import { env } from "@/config/env";
import { BASE_SEPOLIA_CALLBACK_PROXY, tokenByAddress } from "@/config/contracts";
import { useIncidents, useProtocols, useVaultSettings, type Incident } from "@/hooks/useSentra";
import { useTx } from "@/hooks/useTx";
import { originClient, reactiveClient, vaultClient } from "@/lib/clients";
import { formatAmount, formatDate, formatDuration, formatTime, shortAddress } from "@/lib/format";
import { getLogsAtBlock } from "@/lib/logs";
import { kindLabel, kindPast, REASONS } from "@/lib/language";

export default function IncidentPage() {
  return (
    <WalletGate unlocks="Connect your wallet to see what happened with your protection.">
      <Suspense fallback={<Loading what="Piecing together what happened" />}>
        <IncidentDetail />
      </Suspense>
    </WalletGate>
  );
}

const ev = (abi: readonly unknown[], name: string) => getAbiItem({ abi, name } as never) as AbiEvent;

/** Finds the transaction behind each on-chain record by reading logs at the exact block it was recorded. */
function useIncidentTxs(inc?: Incident) {
  return useQuery({
    queryKey: ["incident-txs", inc?.eventId, inc?.rule.id.toString(), inc?.stage],
    enabled: Boolean(inc),
    queryFn: async () => {
      const i = inc!;
      const safe = async (f: () => Promise<{ transactionHash: Hex | null }[]>) => {
        try {
          return (await f())[0]?.transactionHash ?? undefined;
        } catch {
          return undefined;
        }
      };
      const [signal, observed, received, outcome] = await Promise.all([
        safe(() =>
          getLogsAtBlock({ client: originClient(), address: env.protocol!, event: ev(mockRiskProtocolAbi, "RiskSignal"), args: { sequence: i.signal.sequence }, block: i.signal.blockNumber }),
        ),
        i.dispatch
          ? safe(() =>
              getLogsAtBlock({ client: reactiveClient(), address: env.monitor!, event: ev(sentraMonitorAbi, "SignalObserved"), args: { eventId: i.eventId }, block: i.dispatch!.handledBlock }),
            )
          : undefined,
        i.vaultEvent
          ? safe(() =>
              getLogsAtBlock({ client: vaultClient(), address: env.vault!, event: ev(sentraVaultAbi, "ProtectionCallbackReceived"), args: { eventId: i.eventId }, block: i.vaultEvent!.firstReceivedBlock }),
            )
          : undefined,
        i.execution
          ? safe(async () => {
              const name =
                i.stage === "completed" ? "ProtectionExecuted" : i.stage === "failed" ? "ProtectionFailed" : i.stage === "recovered" ? "ProtectionRecovered" : "ProtectionSkipped";
              return getLogsAtBlock({ client: vaultClient(), address: env.vault!, event: ev(sentraVaultAbi, name), args: { eventId: i.eventId, ruleId: i.rule.id }, block: i.execution!.blockNumber });
            })
          : undefined,
      ]);
      return { signal, observed, received, outcome };
    },
  });
}

function IncidentDetail() {
  const { eventId } = useParams<{ eventId: string }>();
  const ruleParam = useSearchParams().get("rule");
  const { address } = useConnection();
  const incidents = useIncidents(address);
  const protocols = useProtocols();
  const settings = useVaultSettings();

  const inc = incidents.data?.find(
    (i) => i.eventId.toLowerCase() === eventId.toLowerCase() && (!ruleParam || i.rule.id.toString() === ruleParam),
  );
  const txs = useIncidentTxs(inc);

  if (incidents.isLoading) return <Loading what="Piecing together what happened" />;
  if (incidents.error) return <LoadError error={incidents.error} />;
  if (!inc) {
    return (
      <>
        <PageHeader title="Not found" back={{ href: "/app/activity", label: "Activity" }} />
        <Empty
          title="We couldn't find this one."
          action={
            <ButtonLink href="/app/activity" size="s">
              See your activity
            </ButtonLink>
          }
        >
          It may belong to a different wallet, or be older than the history Sentra looks back through.
        </Empty>
      </>
    );
  }

  const token = tokenByAddress(inc.rule.token);
  const name = protocolName(protocols.data, inc.signal.protocolId);
  const amount = (v: bigint) => (token ? `${formatAmount(v, token.decimals, token.precision)} ${token.symbol}` : v.toString());
  const destination = inc.rule.destKind === 2 ? shortAddress(inc.rule.destination) : destinationPhrase(inc.rule);
  const copy = STAGE_COPY[inc.stage];

  const summary = (() => {
    switch (inc.stage) {
      case "completed":
        return `Sentra moved ${amount(inc.execution!.amount)} to ${destination}, ${formatDuration(inc.execution!.latency)} after the problem started.`;
      case "recovered":
        return `The automatic move didn't work, so you moved ${amount(inc.execution!.amount)} to your safe balance yourself.`;
      default:
        return stageExplanation(inc);
    }
  })();

  const finalTitle =
    inc.stage === "completed"
      ? "Your money was moved"
      : inc.stage === "failed"
        ? "We couldn't move your money"
        : inc.stage === "recovered"
          ? "You moved your money to safety"
          : inc.stage === "skipped"
            ? "Your protection didn't apply"
            : inc.stage === "missed"
              ? "The request didn't arrive in time"
              : "Moving your money";

  const steps: { title: string; chain: SupportedChainId; at?: number; done: boolean; body: string; hash?: string }[] = [
    {
      title: "Sentra spotted a problem",
      chain: originChain.id,
      at: inc.signal.timestamp,
      done: true,
      body: `${name} ${kindPast(inc.signal.kind)}.`,
      hash: txs.data?.signal,
    },
    {
      title: "Sentra asked your vault to act",
      chain: reactiveChain.id,
      at: inc.dispatch?.handledAt,
      done: Boolean(inc.dispatch),
      body:
        inc.dispatch === undefined
          ? "We can't check this step right now because Sentra's watcher couldn't be reached."
          : inc.dispatch
            ? "Sentra checked which protection applied and sent the request on."
            : "Not yet.",
      hash: txs.data?.observed,
    },
    {
      title: "Your vault got the request",
      chain: vaultChain.id,
      at: inc.vaultEvent?.firstReceivedAt,
      done: Boolean(inc.vaultEvent),
      body: inc.vaultEvent ? "Your vault checked that the request really came from Sentra." : "Not yet.",
      hash: txs.data?.received,
    },
    {
      title: finalTitle,
      chain: vaultChain.id,
      at: inc.execution?.executedAt,
      done: Boolean(inc.execution),
      body:
        inc.stage === "completed"
          ? `${amount(inc.execution!.amount)} went from your main balance to ${destination}.`
          : inc.execution
            ? (REASONS[inc.execution.reason]?.explanation || copy.body)
            : inc.stage === "missed"
              ? stageExplanation(inc)
              : "Not yet. Your money hasn't moved.",
      hash: txs.data?.outcome,
    },
  ];

  const heroTone = inc.stage === "completed" || inc.stage === "recovered" ? "bg-greenwash" : NEEDS_ATTENTION.includes(inc.stage) ? "bg-coralwash" : "bg-navy";

  return (
    <>
      <PageHeader title={copy.label} back={{ href: "/app/activity", label: "Activity" }}>
        <StatusText tone={copy.tone}>
          {inc.stage === "completed" || inc.stage === "recovered" ? "Done" : NEEDS_ATTENTION.includes(inc.stage) ? "Needs you" : inc.stage === "skipped" ? "Didn't apply" : "In progress"}
        </StatusText>
      </PageHeader>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,7fr)_minmax(19rem,4fr)] lg:items-start">
        <div className="grid content-start gap-10">
          <section aria-label="Summary" className={`rounded-md px-5 py-5 sm:px-6 ${heroTone}`}>
            <p className="display text-l">{summary}</p>
            <p className="mt-3 text-s text-muted">
              {name} {kindPast(inc.signal.kind)} on {formatDate(inc.signal.timestamp)}. <TextLink href={`/app/rules/${inc.rule.id}`}>See this protection</TextLink>
            </p>
          </section>

          <Recovery inc={inc} />

          <Speed inc={inc} />

          <section aria-labelledby="steps">
            <SectionHeading id="steps" title="What happened, step by step" />
            <ol className="grid gap-1 sm:grid-cols-2">
              {steps.map((s, i) => (
                <li key={s.title} className={`grid grid-cols-[2rem_1fr] gap-3 rounded-sm px-3.5 py-4 sm:grid-cols-[2rem_1fr] ${s.done ? "bg-navy" : "bg-night"}`}>
                  <span
                    aria-hidden
                    className={`flex h-8 w-8 items-center justify-center rounded-full text-s font-bold ${s.done ? "bg-green text-night" : "bg-slate text-muted"}`}
                  >
                    {s.done ? <Check size={16} strokeWidth={3} /> : i + 1}
                  </span>
                  <div className="min-w-0">
                    <p className={`font-bold ${s.done ? "" : "text-muted"}`}>{s.title}</p>
                    <p className="mt-0.5 text-s text-muted">{s.body}</p>
                    {s.done && (
                      <p className="mt-2 grid gap-0.5 text-s text-muted">
                        <span>
                          {s.at ? `${formatTime(s.at)} · ` : ""}
                          {networks[s.chain].name}
                        </span>
                        <ExternalTx chainId={s.chain} hash={s.hash} label="Check it yourself" />
                      </p>
                    )}
                    <span className="sr-only">{s.done ? "(done)" : "(not yet)"}</span>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>

        <div className="grid content-start gap-4 lg:sticky lg:top-10">
          <section aria-labelledby="where" className="rounded-md bg-navy px-5 py-5 sm:px-6">
            <h2 id="where" className="display text-l">
              Where your money is now
            </h2>
            <p className="mt-2 text-s">
              {inc.stage === "completed"
                ? inc.rule.destKind === 0
                  ? `${amount(inc.execution!.amount)} is in your safe balance in Sentra.`
                  : `${amount(inc.execution!.amount)} was sent to ${inc.rule.destKind === 1 ? "your wallet" : inc.rule.destination}.`
                : inc.stage === "recovered"
                  ? `${amount(inc.execution!.amount)} is in your safe balance in Sentra.`
                  : "Sentra didn't move your money this time. It's still in your main balance, unless you moved it yourself."}
            </p>
            <p className="mt-3">
              <TextLink href="/app/vault">See your money</TextLink>
            </p>
          </section>
          <details className="rounded-md bg-navy px-5 py-4 text-s sm:px-6">
            <summary className="cursor-pointer font-bold">Details for the curious</summary>
            <dl className="mt-4 grid gap-3">
              {inc.execution && <Tech label="Time to act">{formatDuration(inc.execution.latency)} from the warning to your money moving</Tech>}
              {inc.dispatch && inc.vaultEvent && (
                <Tech label="Sentra to your vault">{formatDuration(Math.max(0, inc.vaultEvent.firstReceivedAt - inc.dispatch.handledAt))}</Tech>
              )}
              {settings.data && <Tech label="Time limit">{formatDuration(settings.data.maxCallbackDelay)}</Tech>}
              <Tech label="Warning number">{inc.signal.sequence.toString()}</Tech>
              <Tech label="Warning type">{kindLabel(inc.signal.kind)}</Tech>
              <Tech label="Event ID">
                <span className="break-all">{inc.eventId}</span>
              </Tech>
              <Tech label="Test protocol">
                <Addr chain={originChain.id} a={env.protocol} />
              </Tech>
              <Tech label="Sentra watcher">
                <Addr chain={reactiveChain.id} a={env.monitor} />
              </Tech>
              <Tech label="Your vault">
                <Addr chain={vaultChain.id} a={env.vault} />
              </Tech>
              <Tech label="Delivery service">
                <Addr chain={vaultChain.id} a={settings.data?.callbackProxy ?? BASE_SEPOLIA_CALLBACK_PROXY} />
              </Tech>
            </dl>
          </details>
        </div>
      </div>
    </>
  );
}

/**
 * How long each hop took, from the block clocks of the three networks. Only shown once the vault has acted,
 * so every figure is a measured one. Block clocks tick in whole seconds, so a hop can read as 0.
 */
function Speed({ inc }: { inc: Incident }) {
  const done = inc.stage === "completed" ? inc.execution!.executedAt : undefined;
  if (!inc.dispatch || !done) return null;
  // Each network keeps its own clock, so Reactive's block can be stamped a second before the origin block. Clamp at
  // zero and take the vault hop from the total, so the hops always add up to the total shown.
  const total = Math.max(0, done - inc.signal.timestamp);
  const noticed = Math.min(total, Math.max(0, inc.dispatch.handledAt - inc.signal.timestamp));
  const acted = total - noticed;
  const secs = (n: number) => (n === 1 ? "1 second" : `${n} seconds`);
  const later = (n: number) => (n === 0 ? "Within the same second" : `${secs(n)} later`);
  const hops = [
    { label: "Warning raised", where: networks[originChain.id].name, value: formatTime(inc.signal.timestamp) },
    { label: "Sentra noticed it", where: networks[reactiveChain.id].name, value: later(noticed) },
    { label: "Your vault acted", where: networks[vaultChain.id].name, value: later(acted) },
  ];
  return (
    <section aria-labelledby="speed" className="rounded-md bg-navy px-5 py-5 sm:px-6">
      <SectionHeading id="speed" title="How fast it was" />
      <p className="display tabular text-xl">{secs(total)}</p>
      <p className="mt-1 text-s text-muted">from the warning to your vault acting, with nobody needing to be awake.</p>
      <ol className="mt-5 grid gap-1 sm:grid-cols-3">
        {hops.map((h) => (
          <li key={h.label} className="rounded-sm bg-night px-3.5 py-3">
            <p className="font-bold">{h.label}</p>
            <p className="tabular text-s">{h.value}</p>
            <p className="text-s text-muted">{h.where}</p>
          </li>
        ))}
      </ol>
      <p className="mt-4 text-s text-muted">
        Times come from each network&apos;s own block clock, which counts in whole seconds, so each step is accurate to about a second.
      </p>
    </section>
  );
}

function Tech({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-0.5">
      <dt className="text-muted">{label}</dt>
      <dd className="tabular">{children}</dd>
    </div>
  );
}

function Addr({ chain, a }: { chain: SupportedChainId; a?: string }) {
  if (!a) return <span>Not set</span>;
  return (
    <a href={addressUrl(chain, a)} target="_blank" rel="noreferrer">
      {shortAddress(a)}
    </a>
  );
}

function Recovery({ inc }: { inc: Incident }) {
  const tx = useTx();
  const token = tokenByAddress(inc.rule.token);
  if (!token) return null;
  const amount = `${formatAmount(inc.rule.protectedAmount, token.decimals, token.precision)} ${token.symbol}`;

  const panel = (title: string, body: string, onClick: () => void, disabled: boolean, done: string) => (
    <section aria-label="What you can do" className="rounded-md bg-coralwash px-5 py-5 sm:px-6">
      <p className="flex items-center gap-2.5 font-bold text-coral">
        <StatusIcon tone="attention" /> {title}
      </p>
      <p className="mt-2 max-w-2xl text-s">{body}</p>
      <div className="mt-4">
        <Button disabled={disabled || tx.busy} onClick={onClick}>
          {tx.busy ? "Waiting for your wallet…" : "Move to safe balance"}
        </Button>
      </div>
      <TxStatus phase={tx.phase} hash={tx.hash} error={tx.error} chainId={vaultChain.id} successText={done} />
    </section>
  );

  if (inc.stage === "failed") {
    return panel(
      "You can still move your money to safety",
      `Move what this protection covers into your safe balance. Right now that's ${amount}. It stays in your vault, and only you can do this.`,
      () => tx.run({ chainId: vaultChain.id, address: env.vault!, abi: sentraVaultAbi, functionName: "recover", args: [inc.eventId, inc.rule.id] }),
      inc.rule.protectedAmount === 0n,
      "Done. Your money is in your safe balance.",
    );
  }

  if (inc.stage === "missed" && inc.rule.protectedAmount > 0n) {
    return panel(
      "You can still move your money to safety",
      `Sentra didn't get to move your money this time. You can move what this protection covers, ${amount}, to your safe balance yourself.`,
      () => tx.run({ chainId: vaultChain.id, address: env.vault!, abi: sentraVaultAbi, functionName: "shield", args: [token.address, inc.rule.protectedAmount] }),
      false,
      "Done. Your money is in your safe balance.",
    );
  }
  return null;
}
