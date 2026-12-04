"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { getAbiItem, type AbiEvent, type Hex } from "viem";
import { useConnection } from "wagmi";
import { mockRiskProtocolAbi } from "@/abi/MockRiskProtocol";
import { sentraMonitorAbi } from "@/abi/SentraMonitor";
import { sentraVaultAbi } from "@/abi/SentraVault";
import { StageLabel, stageExplanation } from "@/components/app/IncidentStage";
import { destinationPhrase, protocolName } from "@/components/app/RuleSummary";
import { LoadError, Loading, Mark, Message, RequireWallet } from "@/components/app/States";
import { Button } from "@/components/ui/Button";
import { ExternalTx } from "@/components/ui/ExternalTx";
import { TxStatus } from "@/components/ui/TxStatus";
import { addressUrl, networks, originChain, reactiveChain, vaultChain, type SupportedChainId } from "@/config/chains";
import { env } from "@/config/env";
import { BASE_SEPOLIA_CALLBACK_PROXY, tokenByAddress } from "@/config/contracts";
import { useIncidents, useProtocols, useVaultSettings, type Incident } from "@/hooks/useSentra";
import { useTx } from "@/hooks/useTx";
import { originClient, reactiveClient, vaultClient } from "@/lib/clients";
import { formatAmount, formatDate, formatDuration, shortAddress } from "@/lib/format";
import { getLogsAtBlock } from "@/lib/logs";
import { kindLabel, kindPast, REASONS } from "@/lib/language";

export default function IncidentPage() {
  return (
    <RequireWallet purpose="Incidents are shown for the rules your wallet created.">
      <Suspense fallback={<Loading />}>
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

  if (incidents.isLoading) return <Loading what="Reading this incident from all three networks" />;
  if (incidents.error) return <LoadError error={incidents.error} />;
  if (!inc) {
    return (
      <Message title="This incident isn't linked to your rules.">
        It may belong to another wallet, or be older than the history Sentra reads. <Link href="/app/activity">See your activity</Link>.
      </Message>
    );
  }

  const token = tokenByAddress(inc.rule.token);
  const name = protocolName(protocols.data, inc.signal.protocolId);
  const amount = (v: bigint) => (token ? `${formatAmount(v, token.decimals, token.precision)} ${token.symbol}` : v.toString());
  const destination = inc.rule.destKind === 2 ? inc.rule.destination : destinationPhrase(inc.rule);

  const headline = (() => {
    switch (inc.stage) {
      case "completed":
        return `Sentra moved ${amount(inc.execution!.amount)} to ${destination} ${formatDuration(inc.execution!.latency)} after ${name} ${kindPast(inc.signal.kind)}.`;
      case "recovered":
        return `The protection action failed, and you then moved ${amount(inc.execution!.amount)} to your safe balance.`;
      default:
        return stageExplanation(inc);
    }
  })();

  const steps: { title: string; chain: SupportedChainId; at?: number; done: boolean; body: string; hash?: string }[] = [
    {
      title: "Risk detected",
      chain: originChain.id,
      at: inc.signal.timestamp,
      done: true,
      body: `${name} ${kindPast(inc.signal.kind)}. This was risk signal number ${inc.signal.sequence} from the protocol.`,
      hash: txs.data?.signal,
    },
    {
      title: "Sentra requested protection",
      chain: reactiveChain.id,
      at: inc.dispatch?.handledAt,
      done: Boolean(inc.dispatch),
      body:
        inc.dispatch === undefined
          ? "Sentra couldn't reach Reactive Lasna to check this step."
          : inc.dispatch
            ? `Sentra's monitor received the event, matched it against ${inc.dispatch.matchedRules} armed rule${inc.dispatch.matchedRules === 1 ? "" : "s"} and requested ${inc.dispatch.callbacks} protection action${inc.dispatch.callbacks === 1 ? "" : "s"}.`
            : "Not yet. Sentra's monitor hasn't reported this event.",
      hash: txs.data?.observed,
    },
    {
      title: "Protection action received",
      chain: vaultChain.id,
      at: inc.vaultEvent?.firstReceivedAt,
      done: Boolean(inc.vaultEvent),
      body: inc.vaultEvent
        ? "Your vault received the action and confirmed it came from Reactive Network on behalf of Sentra's monitor."
        : "Not yet. No protection action for this event has reached your vault.",
      hash: txs.data?.received,
    },
    {
      title:
        inc.stage === "completed"
          ? "Withdrawal completed"
          : inc.stage === "failed"
            ? "Action failed"
            : inc.stage === "recovered"
              ? "Recovered"
              : inc.stage === "skipped"
                ? "Rule not applied"
                : inc.stage === "missed"
                  ? "Did not arrive in time"
                  : "Funds not moved yet",
      chain: vaultChain.id,
      at: inc.execution?.executedAt,
      done: Boolean(inc.execution),
      body:
        inc.stage === "completed"
          ? `${amount(inc.execution!.amount)} moved from your active balance to ${destination}.`
          : inc.execution
            ? `${REASONS[inc.execution.reason]?.title ?? ""}. ${REASONS[inc.execution.reason]?.explanation ?? ""}`.replace(/^\. /, "")
            : stageExplanation(inc),
      hash: txs.data?.outcome,
    },
  ];

  return (
    <div className="grid gap-16">
      <section>
        <p className="text-s font-bold text-ash">
          <Link href="/app/activity" className="text-ash">Activity</Link> / Incident
        </p>
        <h1 className="mt-4 max-w-4xl text-l font-bold">
          {name} {kindPast(inc.signal.kind)}
        </h1>
        <p className="mt-2 text-ash">{formatDate(inc.signal.timestamp)} · Rule {inc.rule.id.toString()}</p>
        <div className="mt-8 max-w-3xl">
          <StageLabel stage={inc.stage} />
          <p className="mt-2 text-l">{headline}</p>
        </div>
      </section>

      <Recovery inc={inc} />

      <section>
        <h2 className="text-l font-bold">What happened</h2>
        <ol className="mt-8 grid gap-8">
          {steps.map((s, i) => (
            <li key={s.title} className="grid gap-2 md:grid-cols-[3rem_minmax(0,5fr)_minmax(0,3fr)] md:gap-8">
              <span className={`text-l font-bold ${s.done ? "text-guard" : "text-ash"}`}>{i + 1}</span>
              <div className={s.done ? "" : "text-ash"}>
                <p className="font-bold">{s.title}</p>
                <p className="mt-1">{s.body}</p>
              </div>
              <div className="text-s">
                <p className="font-bold">{networks[s.chain].name}</p>
                <p className="text-ash">{networks[s.chain].role}</p>
                {s.done && s.at ? <p className="tabular mt-1">{formatDate(s.at)}</p> : null}
                {s.done && <div className="mt-1"><ExternalTx chainId={s.chain} hash={s.hash} /></div>}
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="grid gap-12 md:grid-cols-2 md:gap-16">
        <div>
          <h2 className="font-bold">Where your funds are</h2>
          <p className="mt-2">
            {inc.stage === "completed"
              ? inc.rule.destKind === 0
                ? `${amount(inc.execution!.amount)} is in your safe balance in the Sentra vault on Base Sepolia.`
                : `${amount(inc.execution!.amount)} was sent to ${inc.rule.destKind === 1 ? "your wallet" : inc.rule.destination} on Base Sepolia.`
              : inc.stage === "recovered"
                ? `${amount(inc.execution!.amount)} is in your safe balance in the Sentra vault on Base Sepolia.`
                : "Sentra did not move your funds for this event. They are still in your active balance unless you moved them yourself."}
          </p>
          <p className="mt-2 text-s text-ash">
            <Link href="/app/vault">Check your vault</Link>
          </p>
        </div>
        <details className="text-s">
          <summary className="cursor-pointer font-bold">Technical details</summary>
          <dl className="mt-4 grid gap-3">
            <Tech label="Event identifier"><span className="break-all">{inc.eventId}</span></Tech>
            <Tech label="Signal sequence">{inc.signal.sequence.toString()}</Tech>
            <Tech label="Signal type">{kindLabel(inc.signal.kind)} ({inc.signal.kind})</Tech>
            <Tech label="Rule">{inc.rule.id.toString()}</Tech>
            {inc.execution && <Tech label="Measured latency">{formatDuration(inc.execution.latency)} from origin block to vault block</Tech>}
            {inc.dispatch && inc.vaultEvent && (
              <Tech label="Monitor to vault">{formatDuration(Math.max(0, inc.vaultEvent.firstReceivedAt - inc.dispatch.handledAt))}</Tech>
            )}
            {settings.data && <Tech label="Vault time window">{formatDuration(settings.data.maxCallbackDelay)}</Tech>}
            <Tech label="Risk protocol"><Addr chain={originChain.id} a={env.protocol} /></Tech>
            <Tech label="Sentra monitor"><Addr chain={reactiveChain.id} a={env.monitor} /></Tech>
            <Tech label="Sentra vault"><Addr chain={vaultChain.id} a={env.vault} /></Tech>
            <Tech label="Callback proxy"><Addr chain={vaultChain.id} a={settings.data?.callbackProxy ?? BASE_SEPOLIA_CALLBACK_PROXY} /></Tech>
          </dl>
        </details>
      </section>
    </div>
  );
}

function Tech({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[9rem_1fr] gap-4">
      <dt className="text-ash">{label}</dt>
      <dd className="tabular">{children}</dd>
    </div>
  );
}

function Addr({ chain, a }: { chain: SupportedChainId; a?: string }) {
  if (!a) return <span>—</span>;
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

  if (inc.stage === "failed") {
    return (
      <section className="bg-mist p-6 md:p-8">
        <p className="flex items-center gap-2 font-bold"><Mark tone="ink" /> Recovery available</p>
        <p className="mt-2 max-w-2xl text-s">
          Move the amount this rule protects into your safe balance now. This stays inside your vault and only you can do
          it. It uses your active balance at this moment: right now{" "}
          <strong>{formatAmount(inc.rule.protectedAmount, token.decimals, token.precision)} {token.symbol}</strong>.
        </p>
        <div className="mt-5">
          <Button
            variant="guard"
            disabled={tx.busy || inc.rule.protectedAmount === 0n}
            onClick={() => tx.run({ chainId: vaultChain.id, address: env.vault!, abi: sentraVaultAbi, functionName: "recover", args: [inc.eventId, inc.rule.id] })}
          >
            {tx.busy ? "Waiting…" : "Move to safe balance"}
          </Button>
        </div>
        <TxStatus phase={tx.phase} hash={tx.hash} error={tx.error} chainId={vaultChain.id} successText="Recovered. The funds are in your safe balance." />
      </section>
    );
  }

  if (inc.stage === "missed" && inc.rule.protectedAmount > 0n) {
    return (
      <section className="bg-mist p-6 md:p-8">
        <p className="flex items-center gap-2 font-bold"><Mark tone="ink" /> You can still act</p>
        <p className="mt-2 max-w-2xl text-s">
          Sentra did not complete this protection action. You can move the amount your rule covers to your safe balance
          yourself: <strong>{formatAmount(inc.rule.protectedAmount, token.decimals, token.precision)} {token.symbol}</strong>.
        </p>
        <div className="mt-5">
          <Button
            variant="guard"
            disabled={tx.busy}
            onClick={() => tx.run({ chainId: vaultChain.id, address: env.vault!, abi: sentraVaultAbi, functionName: "shield", args: [token.address, inc.rule.protectedAmount] })}
          >
            {tx.busy ? "Waiting…" : "Move to safe balance"}
          </Button>
        </div>
        <TxStatus phase={tx.phase} hash={tx.hash} error={tx.error} chainId={vaultChain.id} successText="Moved to your safe balance." />
      </section>
    );
  }
  return null;
}
