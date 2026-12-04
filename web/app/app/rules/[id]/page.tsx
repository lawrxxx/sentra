"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState, type ReactNode } from "react";
import { formatUnits, getAbiItem, getAddress, isAddress, parseUnits, type AbiEvent, type Address, type Hex } from "viem";
import { useConnection } from "wagmi";
import { sentraMonitorAbi } from "@/abi/SentraMonitor";
import { sentraVaultAbi } from "@/abi/SentraVault";
import { StageLabel, stageExplanation } from "@/components/app/IncidentStage";
import { RuleStatusLabel, ruleState } from "@/components/app/RuleStatus";
import { destinationPhrase, protocolName, RuleSummary } from "@/components/app/RuleSummary";
import { LoadError, Loading, Message, RequireWallet } from "@/components/app/States";
import { Button, ButtonLink } from "@/components/ui/Button";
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
import { DESTINATIONS, kindPast, maskPhrase } from "@/lib/language";

export default function RulePage() {
  return (
    <RequireWallet purpose="Connect your wallet to see and manage this protection.">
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

  if (ruleId === undefined) return <Message title="We couldn't find that protection." action={<ButtonLink href="/app/rules">See your protection</ButtonLink>} />;
  if (rule.isLoading) return <Loading what="Getting this protection" />;
  if (rule.error) return <LoadError error={rule.error} />;
  if (!rule.data) return <Message title="We couldn't find that protection." action={<ButtonLink href="/app/rules">See your protection</ButtonLink>} />;

  const r = rule.data;
  const mine = address && r.owner.toLowerCase() === address.toLowerCase();
  const token = tokenByAddress(r.token);
  const bal = balances.data?.find((b) => b.token.address.toLowerCase() === r.token.toLowerCase());
  const history = (incidents.data ?? []).filter((i) => i.rule.id === r.id);
  const state = ruleState(r);
  const on = state === "active" || state === "pending" || state === "unknown";
  const amount = (v: bigint) => (token ? `${formatAmount(v, token.decimals, token.precision)} ${token.symbol}` : v.toString());

  return (
    <div className="grid gap-14 md:gap-20">
      <section>
        <Link href="/app/rules" className="inline-flex items-center gap-2 font-bold text-stone no-underline hover:text-charcoal">
          <ArrowLeft size={18} aria-hidden /> Your protection
        </Link>
        <div className="mt-8 grid gap-8 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] md:gap-12">
          <div>
            <RuleStatusLabel rule={r} withExplanation />
            <div className="mt-6">
              <RuleSummary rule={r} protocols={protocols.data} size="l" on={on ? "light" : "muted"} />
            </div>
            {!mine && <p className="mt-5 font-bold">This protection belongs to another wallet, so you can look but not change it.</p>}
          </div>
          {on && bal && token && (
            <div className="self-start rounded-lg bg-fern p-6 md:p-8">
              <p className="font-bold">If it happened now</p>
              <p className="mt-2 text-l font-bold tabular">{amount(r.protectedAmount)}</p>
              <p className="mt-3">would move to {destinationPhrase(r)}.</p>
              <p className="mt-5 text-s">
                Your main balance: <strong className="tabular">{amount(bal.active)}</strong>
                <br />
                <Link href="/app/vault" className="font-bold">
                  Manage your money
                </Link>
              </p>
            </div>
          )}
        </div>
      </section>

      <section className="grid gap-14 md:grid-cols-2 md:gap-16">
        <div>
          <h2 className="text-l font-bold">The details</h2>
          <dl className="mt-5 grid gap-3">
            <Row label="Watching">{protocolName(protocols.data, r.protocolId)}</Row>
            <Row label="Steps in when it">{maskPhrase(r.triggerMask)}</Row>
            <Row label="Moves">
              {percent(r.shareBps) === "all" ? "Everything" : percent(r.shareBps)} in your main {token?.symbol} balance
            </Row>
            <Row label="Limit">{r.maxAmount > 0n ? `Up to ${amount(r.maxAmount)} at once` : "No limit"}</Row>
            <Row label="Sends it to">
              <span className="break-all">{r.destKind === 2 ? r.destination : destinationPhrase(r)}</span>
            </Row>
            <Row label="Lasts">{r.expiresAt ? `Until ${formatDate(r.expiresAt)}` : "Until you turn it off"}</Row>
            <Row label="Set up">{formatDate(r.createdAt)}</Row>
            {r.updatedAt !== r.createdAt && <Row label="Last changed">{formatDate(r.updatedAt)}</Row>}
          </dl>
          <div className="mt-6 grid gap-1">
            <ExternalTx chainId={vaultChain.id} hash={txs.data?.created} label="See when it was saved" />
            {r.tracked && <ExternalTx chainId={reactiveChain.id} hash={txs.data?.tracked} label="See when Sentra started watching" />}
          </div>
        </div>
        <div>
          <h2 className="text-l font-bold">What it&apos;s done</h2>
          {incidents.isLoading ? (
            <div className="mt-5">
              <Loading what="Checking for news" rows={2} />
            </div>
          ) : history.length === 0 ? (
            <p className="mt-5 text-stone">Nothing yet. No problems have come up for this protection.</p>
          ) : (
            <ul className="mt-5 grid gap-5">
              {history.map((inc) => (
                <li key={inc.eventId}>
                  <Link href={`/app/incidents/${inc.eventId}?rule=${r.id}`} className="block no-underline hover:underline">
                    <StageLabel stage={inc.stage} />
                    <span className="mt-1 block pl-[2.125rem] text-s">
                      {protocolName(protocols.data, inc.signal.protocolId)} {kindPast(inc.signal.kind)} · {timeAgo(inc.signal.timestamp)}
                    </span>
                    <span className="block pl-[2.125rem] text-s text-stone">
                      {inc.stage === "completed" && inc.execution
                        ? `${amount(inc.execution.amount)} moved in ${formatDuration(inc.execution.latency)}.`
                        : stageExplanation(inc)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {mine && r.status === 1 && <ManageRule rule={r} />}
    </div>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-0.5 sm:grid-cols-[10rem_1fr] sm:gap-4">
      <dt className="text-stone">{label}</dt>
      <dd className="font-bold">{children}</dd>
    </div>
  );
}

function ManageRule({ rule }: { rule: Rule }) {
  const token = tokenByAddress(rule.token)!;
  const [pct, setPct] = useState(String(rule.shareBps / 100));
  const [limit, setLimit] = useState(rule.maxAmount > 0n ? formatUnits(rule.maxAmount, token.decimals) : "");
  const [destKind, setDestKind] = useState(rule.destKind);
  const [dest, setDest] = useState(rule.destKind === 2 ? rule.destination : "");
  const [keepExpiry, setKeepExpiry] = useState(true);
  const [confirmOff, setConfirmOff] = useState(false);
  const update = useTx();
  const off = useTx();

  const p = Number(pct);
  const pctError = !(p > 0) || p > 100 ? "Pick a number between 1 and 100." : undefined;
  let max = 0n;
  let limitError: string | undefined;
  if (limit) {
    try {
      max = parseUnits(limit, token.decimals);
    } catch {
      limitError = "Enter a number, like 500.";
    }
  }
  const destError = destKind === 2 && !isAddress(dest) ? "That doesn't look like a wallet address." : undefined;
  const expiry = keepExpiry ? BigInt(rule.expiresAt) : 0n;
  const expiryInPast = keepExpiry && rule.expiresAt !== 0 && rule.expiresAt * 1000 < Date.now();

  return (
    <section className="grid gap-6 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] md:gap-10">
      <div className="rounded-lg bg-mint p-6 md:p-8">
        <h2 className="text-l font-bold">Change settings</h2>
        <p className="mt-2">To watch a different protocol or token, turn this off and set up a new one.</p>
        <div className="mt-6 grid gap-6">
          <Field label="How much to move" inputMode="decimal" value={pct} onChange={(e) => setPct(e.target.value.trim())} suffix="%" error={pctError} />
          <Field
            label="Most to move at once"
            inputMode="decimal"
            placeholder="No limit"
            value={limit}
            onChange={(e) => setLimit(e.target.value.trim())}
            suffix={token.symbol}
            error={limitError}
          />
          <fieldset className="grid gap-2">
            <legend className="mb-2 font-bold">Where it goes</legend>
            {DESTINATIONS.map((d) => (
              <Choice key={d.id} surface="ivory" name="edit-dest" value={String(d.id)} checked={destKind === d.id} onChange={() => setDestKind(d.id)} title={d.short} />
            ))}
          </fieldset>
          {destKind === 2 && <Field label="Wallet address" value={dest} onChange={(e) => setDest(e.target.value.trim())} error={dest ? destError : undefined} spellCheck={false} />}
          {rule.expiresAt !== 0 && (
            <Choice
              type="checkbox"
              surface="ivory"
              name="expiry"
              value="remove"
              checked={!keepExpiry}
              onChange={() => setKeepExpiry((k) => !k)}
              title="Keep it on with no end date"
              description={`It's currently set to end ${formatDate(rule.expiresAt)}.`}
            />
          )}
          <div>
            <Button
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
              {update.busy ? "Waiting for your wallet…" : "Save changes"}
            </Button>
            {expiryInPast && <p className="mt-3">This protection has ended. Choose &quot;no end date&quot; to keep using it.</p>}
            <TxStatus phase={update.phase} hash={update.hash} error={update.error} chainId={vaultChain.id} successText="Your changes are saved." />
          </div>
        </div>
      </div>
      <div className="self-start p-2 md:p-0">
        <h2 className="text-l font-bold">Turn off protection</h2>
        <p className="mt-2">
          Sentra will stop watching for this straight away. Your money stays exactly where it is. To protect it again
          later, you&apos;ll set up a new one.
        </p>
        <div className="mt-6">
          {!confirmOff ? (
            <Button variant="secondary" onClick={() => setConfirmOff(true)}>
              Turn off protection
            </Button>
          ) : (
            <div className="rounded-lg bg-mint p-5">
              <p className="font-bold">Turn this protection off?</p>
              <div className="mt-4 flex flex-wrap gap-3">
                <Button
                  disabled={off.busy}
                  onClick={() => off.run({ chainId: vaultChain.id, address: env.vault!, abi: sentraVaultAbi, functionName: "deactivateRule", args: [rule.id] })}
                >
                  {off.busy ? "Waiting for your wallet…" : "Yes, turn it off"}
                </Button>
                <Button variant="light" onClick={() => setConfirmOff(false)} disabled={off.busy}>
                  Keep it on
                </Button>
              </div>
            </div>
          )}
          <TxStatus phase={off.phase} hash={off.hash} error={off.error} chainId={vaultChain.id} successText="Protection turned off." />
        </div>
      </div>
    </section>
  );
}
