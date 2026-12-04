"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Check } from "lucide-react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { getAbiItem, type AbiEvent, type Hex } from "viem";
import { useConnection } from "wagmi";
import { mockRiskProtocolAbi } from "@/abi/MockRiskProtocol";
import { sentraMonitorAbi } from "@/abi/SentraMonitor";
import { sentraVaultAbi } from "@/abi/SentraVault";
import { STAGE_COPY, stageExplanation } from "@/components/app/IncidentStage";
import { destinationPhrase, protocolName } from "@/components/app/RuleSummary";
import { LoadError, Loading, Message, RequireWallet, StatusIcon } from "@/components/app/States";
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
    <RequireWallet purpose="Connect your wallet to see what happened with your protection.">
      <Suspense fallback={<Loading what="Piecing together what happened" />}>
        <IncidentDetail />
      </Suspense>
    </RequireWallet>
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
      <Message title="We couldn't find this one." action={<ButtonLink href="/app/activity">See your activity</ButtonLink>}>
        It may belong to a different wallet, or be older than the history Sentra looks back through.
      </Message>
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

  return (
    <div className="grid gap-14 md:gap-20">
      <section>
        <Link href="/app/activity" className="inline-flex items-center gap-2 font-bold text-stone no-underline hover:text-charcoal">
          <ArrowLeft size={18} aria-hidden /> Activity
        </Link>
        <div className={`mt-8 rounded-lg p-6 md:p-10 ${inc.stage === "completed" || inc.stage === "recovered" ? "bg-fern" : "bg-mint"}`}>
          <StatusIcon tone={copy.tone} size="l" />
          <h1 className="mt-5 max-w-3xl text-l font-bold">{copy.label}</h1>
          <p className="mt-3 max-w-2xl">{summary}</p>
          <p className="mt-5 text-s">
            {name} {kindPast(inc.signal.kind)} on {formatDate(inc.signal.timestamp)} ·{" "}
            <Link href={`/app/rules/${inc.rule.id}`} className="font-bold">
              See this protection
            </Link>
          </p>
        </div>
      </section>

      <Recovery inc={inc} />

      <section className="grid gap-14 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] md:gap-16">
        <div>
          <h2 className="text-l font-bold">What happened</h2>
          <ol className="mt-6 grid gap-7">
            {steps.map((s, i) => (
              <li key={s.title} className="grid grid-cols-[auto_1fr] gap-4">
                <span
                  aria-hidden
                  className={`flex h-9 w-9 items-center justify-center rounded-full font-bold ${s.done ? "bg-forest text-ivory" : "bg-mint text-stone"}`}
                >
                  {s.done ? <Check size={18} strokeWidth={3} /> : i + 1}
                </span>
                <div className={s.done ? "" : "text-stone"}>
                  <p className="font-bold">{s.title}</p>
                  <p className="mt-0.5">{s.body}</p>
                  {s.done && (
                    <p className="mt-1 flex flex-wrap gap-x-3 text-s text-stone">
                      {s.at ? <span>{formatTime(s.at)}</span> : null}
                      <span>{networks[s.chain].name}</span>
                      <ExternalTx chainId={s.chain} hash={s.hash} label="Check it yourself" />
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </div>
        <div className="grid content-start gap-10">
          <div>
            <h2 className="text-l font-bold">Where your money is now</h2>
            <p className="mt-3">
              {inc.stage === "completed"
                ? inc.rule.destKind === 0
                  ? `${amount(inc.execution!.amount)} is in your safe balance in Sentra.`
                  : `${amount(inc.execution!.amount)} was sent to ${inc.rule.destKind === 1 ? "your wallet" : inc.rule.destination}.`
                : inc.stage === "recovered"
                  ? `${amount(inc.execution!.amount)} is in your safe balance in Sentra.`
                  : "Sentra didn't move your money this time. It's still in your main balance, unless you moved it yourself."}
            </p>
            <p className="mt-3">
              <Link href="/app/vault" className="font-bold text-forest">
                See your money
              </Link>
            </p>
          </div>
          <details className="rounded-lg bg-mint p-5 text-s">
            <summary className="cursor-pointer font-bold">Details for the curious</summary>
            <dl className="mt-4 grid gap-3">
              {inc.execution && <Tech label="Time to act">{formatDuration(inc.execution.latency)} from the warning to your money moving</Tech>}
              {inc.dispatch && inc.vaultEvent && (
                <Tech label="Sentra to your vault">{formatDuration(Math.max(0, inc.vaultEvent.firstReceivedAt - inc.dispatch.handledAt))}</Tech>
              )}
              {settings.data && <Tech label="Time limit">{formatDuration(settings.data.maxCallbackDelay)}</Tech>}
              <Tech label="Warning number">{inc.signal.sequence.toString()}</Tech>
              <Tech label="Warning type">{kindLabel(inc.signal.kind)}</Tech>
              <Tech label="Event ID"><span className="break-all">{inc.eventId}</span></Tech>
              <Tech label="Test protocol"><Addr chain={originChain.id} a={env.protocol} /></Tech>
              <Tech label="Sentra watcher"><Addr chain={reactiveChain.id} a={env.monitor} /></Tech>
              <Tech label="Your vault"><Addr chain={vaultChain.id} a={env.vault} /></Tech>
              <Tech label="Delivery service"><Addr chain={vaultChain.id} a={settings.data?.callbackProxy ?? BASE_SEPOLIA_CALLBACK_PROXY} /></Tech>
            </dl>
          </details>
        </div>
      </section>
    </div>
  );
}

function Tech({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-0.5 sm:grid-cols-[9rem_1fr] sm:gap-4">
      <dt className="text-stone">{label}</dt>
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
    <section className="grid gap-6 rounded-lg bg-mint p-6 md:grid-cols-[minmax(0,3fr)_auto] md:items-center md:p-8">
      <div>
        <p className="inline-flex items-center gap-2.5 text-l font-bold">
          <StatusIcon tone="attention" /> {title}
        </p>
        <p className="mt-2 max-w-2xl">{body}</p>
        <TxStatus phase={tx.phase} hash={tx.hash} error={tx.error} chainId={vaultChain.id} successText={done} />
      </div>
      <Button disabled={disabled || tx.busy} onClick={onClick}>
        {tx.busy ? "Waiting for your wallet…" : "Move to safe balance"}
      </Button>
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
