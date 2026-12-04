"use client";

import { useQuery } from "@tanstack/react-query";
import { useParams } from "next/navigation";
import { useState } from "react";
import { formatUnits, getAbiItem, getAddress, isAddress, parseUnits, type AbiEvent, type Address, type Hex } from "viem";
import { useConnection } from "wagmi";
import { sentraMonitorAbi } from "@/abi/SentraMonitor";
import { sentraVaultAbi } from "@/abi/SentraVault";
import { isOn, RuleStatusLabel, ruleState } from "@/components/app/RuleStatus";
import { destinationPhrase, ProtectionFlow, protocolName, ruleParts } from "@/components/app/RuleSummary";
import { Empty, Figure, LoadError, Loading, PageHeader, SectionHeading, TextLink, WalletGate } from "@/components/app/States";
import { buildTimeline, Timeline } from "@/components/app/Timeline";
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
import { formatAmount, formatDate } from "@/lib/format";
import { getLogsAtBlock } from "@/lib/logs";
import { DESTINATIONS } from "@/lib/language";

export default function RulePage() {
  return (
    <WalletGate unlocks="Connect your wallet to see and manage this protection.">
      <RuleDetail />
    </WalletGate>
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

  const notFound = (
    <>
      <PageHeader title="Protection" back={{ href: "/app/rules", label: "Protect" }} />
      <Empty
        title="We couldn't find that protection."
        action={
          <ButtonLink href="/app/rules" size="s">
            See your protection
          </ButtonLink>
        }
      >
        It may belong to a different wallet, or the link may be wrong.
      </Empty>
    </>
  );
  if (ruleId === undefined) return notFound;
  if (rule.isLoading) return <Loading what="Getting this protection" />;
  if (rule.error) return <LoadError error={rule.error} />;
  if (!rule.data) return notFound;

  const r = rule.data;
  const mine = address && r.owner.toLowerCase() === address.toLowerCase();
  const token = tokenByAddress(r.token);
  const bal = balances.data?.find((b) => b.token.address.toLowerCase() === r.token.toLowerCase());
  const history = (incidents.data ?? []).filter((i) => i.rule.id === r.id);
  const on = isOn(r);
  const amount = (v: bigint) => (token ? `${formatAmount(v, token.decimals, token.precision)} ${token.symbol}` : v.toString());

  return (
    <>
      <PageHeader title={protocolName(protocols.data, r.protocolId)} back={{ href: "/app/rules", label: "Protect" }}>
        <RuleStatusLabel rule={r} withExplanation />
      </PageHeader>
      {!mine && (
        <p className="mb-6 rounded-sm bg-slate px-4 py-3 text-s font-bold">This protection belongs to another wallet, so you can look but not change it.</p>
      )}

      <div className="grid gap-10 lg:grid-cols-[minmax(0,7fr)_minmax(19rem,4fr)] lg:items-start">
        <div className="grid content-start gap-10">
          <section aria-label="This protection" className="rounded-md bg-navy px-4 py-5 sm:px-6">
            <ProtectionFlow layout="grid" parts={ruleParts(r, protocols.data)} muted={!on} />
            <dl className="mt-6 grid gap-x-8 gap-y-4 px-1 sm:grid-cols-2">
              <Figure label="Limit" value={r.maxAmount > 0n ? `Up to ${amount(r.maxAmount)} at once` : "No limit"} />
              <Figure label="Lasts" value={r.expiresAt ? `Until ${formatDate(r.expiresAt)}` : "Until you turn it off"} />
              <Figure label="Set up" value={formatDate(r.createdAt)} />
              {r.updatedAt !== r.createdAt && <Figure label="Last changed" value={formatDate(r.updatedAt)} />}
              {r.destKind === 2 && (
                <div className="sm:col-span-2">
                  <dt className="eyebrow">Sends money to</dt>
                  <dd className="tabular mt-0.5 break-all font-bold">{r.destination}</dd>
                </div>
              )}
            </dl>
            <div className="mt-5 flex flex-wrap gap-x-5 gap-y-1 px-1">
              <ExternalTx chainId={vaultChain.id} hash={txs.data?.created} label="See when it was saved" />
              {r.tracked && <ExternalTx chainId={reactiveChain.id} hash={txs.data?.tracked} label="See when Sentra started watching" />}
            </div>
          </section>

          <section>
            <SectionHeading title="What it's done" />
            {incidents.isLoading ? (
              <Loading what="Checking for news" rows={2} />
            ) : history.length === 0 ? (
              <Empty title="Nothing yet">No problems have come up for this protection. If one does, you&apos;ll see each step here.</Empty>
            ) : (
              <Timeline entries={buildTimeline({ incidents: history, rules: [], txs: [], protocols: protocols.data })} />
            )}
          </section>
        </div>

        <div className="grid content-start gap-4 lg:sticky lg:top-10">
          {on && bal && token && (
            <section aria-label="Covered right now" className="rounded-md bg-limewash px-5 py-5 sm:px-6">
              <p className="eyebrow">If it happened now</p>
              <p className="display tabular mt-1 text-l">{amount(r.protectedAmount)}</p>
              <p className="mt-1 text-s">would move to {destinationPhrase(r)}.</p>
              <p className="mt-4 text-s text-muted">
                From your main balance of <strong className="tabular text-fg">{amount(bal.active)}</strong>.
              </p>
              <p className="mt-3">
                <TextLink href="/app/vault">Manage money</TextLink>
              </p>
            </section>
          )}
          {mine && r.status === 1 && <ManageRule rule={r} ended={ruleState(r) === "expired"} />}
        </div>
      </div>
    </>
  );
}

function ManageRule({ rule, ended }: { rule: Rule; ended: boolean }) {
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
    <>
      <section aria-labelledby="change" className="rounded-md bg-navy px-5 py-5 sm:px-6">
        <h2 id="change" className="display text-l">
          Change settings
        </h2>
        <p className="mt-1 text-s text-muted">
          {ended ? "This protection has ended. Choose no end date to keep using it." : "To watch a different protocol or token, turn this off and set up a new one."}
        </p>
        <div className="mt-5 grid gap-5">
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
          <fieldset className="grid gap-1">
            <legend className="mb-1.5 text-s font-bold">Where it goes</legend>
            {DESTINATIONS.map((d) => (
              <Choice onCard key={d.id} name="edit-dest" value={String(d.id)} checked={destKind === d.id} onChange={() => setDestKind(d.id)} title={d.short} />
            ))}
          </fieldset>
          {destKind === 2 && (
            <Field label="Wallet address" value={dest} onChange={(e) => setDest(e.target.value.trim())} error={dest ? destError : undefined} spellCheck={false} />
          )}
          {rule.expiresAt !== 0 && (
            <Choice
              onCard
              type="checkbox"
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
              className="w-full"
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
            <TxStatus phase={update.phase} hash={update.hash} error={update.error} chainId={vaultChain.id} successText="Your changes are saved." />
          </div>
        </div>
      </section>

      <section aria-labelledby="turn-off" className="px-1 pt-2">
        <h2 id="turn-off" className="font-bold">
          Turn off protection
        </h2>
        <p className="mt-1 text-s text-muted">Sentra stops watching for this straight away. Your money stays exactly where it is.</p>
        <div className="mt-3">
          {!confirmOff ? (
            <Button variant="secondary" size="s" onClick={() => setConfirmOff(true)}>
              Turn off protection
            </Button>
          ) : (
            <div className="rounded-sm bg-coralwash px-4 py-4">
              <p className="font-bold">Turn this protection off?</p>
              <p className="mt-1 text-s">To protect this money again later, you&apos;ll set up a new one.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  size="s"
                  disabled={off.busy}
                  onClick={() => off.run({ chainId: vaultChain.id, address: env.vault!, abi: sentraVaultAbi, functionName: "deactivateRule", args: [rule.id] })}
                >
                  {off.busy ? "Waiting for your wallet…" : "Yes, turn it off"}
                </Button>
                <Button variant="secondary" size="s" onClick={() => setConfirmOff(false)} disabled={off.busy}>
                  Keep it on
                </Button>
              </div>
            </div>
          )}
          <TxStatus phase={off.phase} hash={off.hash} error={off.error} chainId={vaultChain.id} successText="Protection turned off." />
        </div>
      </section>
    </>
  );
}
