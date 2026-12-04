"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { getAbiItem, getAddress, isAddress, parseUnits, type AbiEvent, type Address, type Hex } from "viem";
import { useConnection } from "wagmi";
import { sentraMonitorAbi } from "@/abi/SentraMonitor";
import { sentraVaultAbi } from "@/abi/SentraVault";
import { StageLabel, stageExplanation } from "@/components/app/IncidentStage";
import { RuleStatusLabel, ruleState } from "@/components/app/RuleStatus";
import { destinationPhrase, protocolName, RuleSummary } from "@/components/app/RuleSummary";
import { LoadError, Loading, Message, RequireWallet } from "@/components/app/States";
import { Button } from "@/components/ui/Button";
import { Choice } from "@/components/ui/Choice";
import { ExternalTx } from "@/components/ui/ExternalTx";
import { Field } from "@/components/ui/Field";
import { TxStatus } from "@/components/ui/TxStatus";
import { reactiveChain, vaultChain } from "@/config/chains";
import { env } from "@/config/env";
import { tokenByAddress } from "@/config/contracts";
import { useBalances, useIncidents, useProtocols, useRule, type Rule } from "@/hooks/useSentra";
import { useTx } from "@/hooks/useTx";
import { reactiveClient, vaultClient } from "@/lib/clients";
import { formatAmount, formatDate, formatDuration, percent, timeAgo } from "@/lib/format";
import { getLogsAtBlock } from "@/lib/logs";
import { DESTINATIONS, kindLabel, maskPhrase } from "@/lib/language";

export default function RulePage() {
  return (
    <RequireWallet purpose="Rules belong to the wallet that created them.">
      <RuleDetail />
    </RequireWallet>
  );
}

function useRuleTxs(rule?: Rule | null) {
  return useQuery({
    queryKey: ["rule-txs", rule?.id.toString(), rule?.trackedBlock?.toString()],
    enabled: Boolean(rule),
    staleTime: Infinity,
    queryFn: async () => {
      const created = await getLogsAtBlock({
        client: vaultClient(),
        address: env.vault!,
        event: getAbiItem({ abi: sentraVaultAbi, name: "RuleActivated" }) as AbiEvent,
        args: { ruleId: rule!.id },
        block: rule!.createdBlock,
      });
      let tracked: Hex | undefined;
      if (rule!.trackedBlock) {
        try {
          const logs = await getLogsAtBlock({
            client: reactiveClient(),
            address: env.monitor!,
            event: getAbiItem({ abi: sentraMonitorAbi, name: "RuleTracked" }) as AbiEvent,
            args: { ruleId: rule!.id },
            block: rule!.trackedBlock,
          });
          tracked = logs[0]?.transactionHash ?? undefined;
        } catch {
          tracked = undefined;
        }
      }
      return { created: created[0]?.transactionHash ?? undefined, tracked };
    },
  });
}

function RuleDetail() {
  const params = useParams<{ id: string }>();
  const ruleId = /^\d+$/.test(params.id) ? BigInt(params.id) : undefined;
  const { address } = useConnection();
  const rule = useRule(ruleId);
  const protocols = useProtocols();
  const balances = useBalances(address);
  const incidents = useIncidents(address);
  const txs = useRuleTxs(rule.data);

  if (ruleId === undefined) return <Message title="That isn't a valid rule number." />;
  if (rule.isLoading) return <Loading what="Reading this rule" />;
  if (rule.error) return <LoadError error={rule.error} />;
  if (!rule.data) return <Message title={`Rule ${ruleId} doesn't exist.`} />;

  const r = rule.data;
  const mine = address && r.owner.toLowerCase() === address.toLowerCase();
  const token = tokenByAddress(r.token);
  const bal = balances.data?.find((b) => b.token.address.toLowerCase() === r.token.toLowerCase());
  const history = (incidents.data ?? []).filter((i) => i.rule.id === r.id);
  const state = ruleState(r);

  return (
    <div className="grid gap-16">
      <section className="grid gap-8 md:grid-cols-[minmax(0,7fr)_minmax(0,3fr)] md:gap-16">
        <div>
          <p className="text-s font-bold text-ash">
            <Link href="/app/rules" className="text-ash">Protection</Link> / Rule {r.id.toString()}
          </p>
          <div className="mt-4">
            <RuleSummary rule={r} protocols={protocols.data} size="l" />
          </div>
          {!mine && <p className="mt-4 text-s font-bold">This rule belongs to another wallet. You can view it but not change it.</p>}
        </div>
        <div>
          <RuleStatusLabel rule={r} withExplanation />
        </div>
      </section>

      <section className="grid gap-12 md:grid-cols-2 md:gap-16">
        <div>
          <h2 className="font-bold">Conditions</h2>
          <dl className="mt-4 grid gap-4 text-s">
            <Row label="Watches">{protocolName(protocols.data, r.protocolId)} on Unichain Sepolia</Row>
            <Row label="Acts when it">{maskPhrase(r.triggerMask)}</Row>
            <Row label="Moves">
              {percent(r.shareBps) === "all" ? "All" : percent(r.shareBps)} of active {token?.symbol}
            </Row>
            <Row label="Limit per action">
              {r.maxAmount > 0n && token ? `${formatAmount(r.maxAmount, token.decimals, token.precision)} ${token.symbol}` : "No limit"}
            </Row>
            <Row label="Sends funds to">
              <span className="break-all">{r.destKind === 2 ? r.destination : destinationPhrase(r)}</span>
            </Row>
            <Row label="Lasts">{r.expiresAt ? `Until ${formatDate(r.expiresAt)}` : "Until you turn it off"}</Row>
            <Row label="Created">{formatDate(r.createdAt)}</Row>
            {r.updatedAt !== r.createdAt && <Row label="Last changed">{formatDate(r.updatedAt)}</Row>}
          </dl>
        </div>
        <div>
          <h2 className="font-bold">Rule history</h2>
          <ol className="mt-4 grid gap-4 text-s">
            <li>
              <p className="font-bold">Rule created</p>
              <p className="text-ash">Saved in your vault on Base Sepolia · {formatDate(r.createdAt)}</p>
              <ExternalTx chainId={vaultChain.id} hash={txs.data?.created} />
            </li>
            <li>
              <p className="font-bold">{r.tracked ? "Rule activated" : state === "inactive" ? "Monitor stopped watching" : "Waiting for activation"}</p>
              <p className="text-ash">
                {r.tracked
                  ? `Sentra's monitor on Reactive Lasna confirmed it is watching · ${formatDate(r.trackedAt)}`
                  : r.tracked === undefined
                    ? "Couldn't reach Reactive Lasna to check."
                    : state === "inactive"
                      ? "The monitor removed this rule after you turned it off."
                      : "Sentra's monitor hasn't confirmed this rule yet."}
              </p>
              {r.tracked && <ExternalTx chainId={reactiveChain.id} hash={txs.data?.tracked} />}
            </li>
          </ol>
          {bal && token && (
            <div className="mt-10">
              <h2 className="font-bold">Vault</h2>
              <p className="mt-2 text-s">
                Active{" "}
                <strong className="tabular">
                  {formatAmount(bal.active, token.decimals, token.precision)} {token.symbol}
                </strong>{" "}
                · Safe{" "}
                <strong className="tabular">
                  {formatAmount(bal.safe, token.decimals, token.precision)} {token.symbol}
                </strong>
              </p>
              <p className="mt-1 text-s">
                This rule would move{" "}
                <strong className="tabular">
                  {formatAmount(r.protectedAmount, token.decimals, token.precision)} {token.symbol}
                </strong>{" "}
                right now. <Link href="/app/vault">Manage vault</Link>
              </p>
            </div>
          )}
        </div>
      </section>

      <section>
        <h2 className="text-l font-bold">What this rule has done</h2>
        {incidents.isLoading ? (
          <Loading what="Checking all three networks" />
        ) : history.length === 0 ? (
          <p className="mt-4 text-ash">No risk events have matched this rule yet.</p>
        ) : (
          <ul className="mt-6 grid gap-6">
            {history.map((inc) => (
              <li key={inc.eventId}>
                <Link href={`/app/incidents/${inc.eventId}?rule=${r.id}`} className="block no-underline hover:underline">
                  <StageLabel stage={inc.stage} />
                  <span className="block text-s">
                    {protocolName(protocols.data, inc.signal.protocolId)}: {kindLabel(inc.signal.kind).toLowerCase()} ·{" "}
                    {timeAgo(inc.signal.timestamp)}
                  </span>
                  <span className="block text-s text-ash">
                    {inc.stage === "completed" && inc.execution && token
                      ? `${formatAmount(inc.execution.amount, token.decimals, token.precision)} ${token.symbol} moved ${formatDuration(inc.execution.latency)} after the event.`
                      : stageExplanation(inc)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {mine && r.status === 1 && <ManageRule rule={r} />}
    </div>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[9rem_1fr] gap-4">
      <dt className="text-ash">{label}</dt>
      <dd className="font-bold">{children}</dd>
    </div>
  );
}

function ManageRule({ rule }: { rule: Rule }) {
  const token = tokenByAddress(rule.token)!;
  const [pct, setPct] = useState(String(rule.shareBps / 100));
  const [limit, setLimit] = useState(rule.maxAmount > 0n ? formatAmount(rule.maxAmount, token.decimals, token.decimals).replace(/,/g, "") : "");
  const [destKind, setDestKind] = useState(rule.destKind);
  const [dest, setDest] = useState(rule.destKind === 2 ? rule.destination : "");
  const [keepExpiry, setKeepExpiry] = useState(true);
  const [confirmOff, setConfirmOff] = useState(false);
  const update = useTx();
  const off = useTx();

  const p = Number(pct);
  const pctError = !(p > 0) || p > 100 ? "Enter a percentage between 0.01 and 100." : undefined;
  let max = 0n;
  let limitError: string | undefined;
  if (limit) {
    try {
      max = parseUnits(limit, token.decimals);
    } catch {
      limitError = "Enter a number, like 500.";
    }
  }
  const destError = destKind === 2 && !isAddress(dest) ? "Enter a valid address." : undefined;
  const expiry = keepExpiry ? BigInt(rule.expiresAt) : 0n;
  const expiryInPast = keepExpiry && rule.expiresAt !== 0 && rule.expiresAt * 1000 < Date.now();

  return (
    <section className="grid gap-12 md:grid-cols-2 md:gap-16">
      <div className="bg-mist p-6 md:p-8">
        <h2 className="font-bold">Change settings</h2>
        <p className="mt-1 text-s text-ash">
          The protocol, the signals and the asset are fixed. To change those, turn this rule off and create a new one.
        </p>
        <div className="mt-6 grid gap-6">
          <Field label="Share of active balance" inputMode="decimal" value={pct} onChange={(e) => setPct(e.target.value.trim())} suffix="%" error={pctError} />
          <Field label="Limit per action (optional)" inputMode="decimal" placeholder="No limit" value={limit} onChange={(e) => setLimit(e.target.value.trim())} suffix={token.symbol} error={limitError} />
          <fieldset className="grid gap-2">
            <legend className="mb-2 text-s font-bold">Send funds to</legend>
            {DESTINATIONS.map((d) => (
              <Choice key={d.id} name="edit-dest" value={String(d.id)} checked={destKind === d.id} onChange={() => setDestKind(d.id)} title={d.short} />
            ))}
          </fieldset>
          {destKind === 2 && <Field label="Address on Base Sepolia" value={dest} onChange={(e) => setDest(e.target.value.trim())} error={dest ? destError : undefined} spellCheck={false} />}
          {rule.expiresAt !== 0 && (
            <label className="flex items-center gap-3 text-s">
              <input type="checkbox" checked={!keepExpiry} onChange={() => setKeepExpiry((k) => !k)} className="accent-[#2f5b44]" />
              Remove the end date ({formatDate(rule.expiresAt)})
            </label>
          )}
          <div>
            <Button
              variant="ink"
              disabled={Boolean(pctError || limitError || destError || expiryInPast) || update.busy}
              onClick={() =>
                update.run({
                  chainId: vaultChain.id,
                  address: env.vault!,
                  abi: sentraVaultAbi,
                  functionName: "updateRule",
                  args: [
                    rule.id,
                    Math.round(p * 100),
                    max,
                    destKind,
                    destKind === 2 ? (getAddress(dest) as Address) : "0x0000000000000000000000000000000000000000",
                    expiry,
                  ],
                })
              }
            >
              {update.busy ? "Waiting…" : "Save changes"}
            </Button>
            {expiryInPast && <p className="mt-2 text-s">This rule has expired. Remove the end date to keep using it.</p>}
            <TxStatus phase={update.phase} hash={update.hash} error={update.error} chainId={vaultChain.id} successText="Rule updated." />
          </div>
        </div>
      </div>
      <div>
        <h2 className="font-bold">Turn off this rule</h2>
        <p className="mt-2 text-s">
          Sentra will stop acting on this rule straight away. Your funds stay exactly where they are. You can&apos;t turn
          a rule back on; create a new one instead.
        </p>
        <div className="mt-5">
          {!confirmOff ? (
            <Button variant="paper" className="bg-mist! hover:bg-sage!" onClick={() => setConfirmOff(true)}>
              Turn off
            </Button>
          ) : (
            <div className="flex flex-wrap gap-3">
              <Button
                variant="ink"
                disabled={off.busy}
                onClick={() => off.run({ chainId: vaultChain.id, address: env.vault!, abi: sentraVaultAbi, functionName: "deactivateRule", args: [rule.id] })}
              >
                {off.busy ? "Waiting…" : "Yes, turn it off"}
              </Button>
              <Button variant="quiet" onClick={() => setConfirmOff(false)} disabled={off.busy}>
                Keep it on
              </Button>
            </div>
          )}
          <TxStatus phase={off.phase} hash={off.hash} error={off.error} chainId={vaultChain.id} successText="Rule turned off." />
        </div>
      </div>
    </section>
  );
}
