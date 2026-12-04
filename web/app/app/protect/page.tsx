"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { decodeEventLog, getAddress, isAddress, parseUnits, type Address, type Hex } from "viem";
import { useConnection } from "wagmi";
import { sentraVaultAbi } from "@/abi/SentraVault";
import { RuleStatusLabel } from "@/components/app/RuleStatus";
import { RuleSummary } from "@/components/app/RuleSummary";
import { LoadError, Loading, Message, RequireWallet } from "@/components/app/States";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Choice } from "@/components/ui/Choice";
import { Field } from "@/components/ui/Field";
import { RuleSentence } from "@/components/ui/RuleSentence";
import { TxStatus } from "@/components/ui/TxStatus";
import { vaultChain } from "@/config/chains";
import { env } from "@/config/env";
import { useBalances, useProtocols, useRule, useVaultSettings } from "@/hooks/useSentra";
import { useTx } from "@/hooks/useTx";
import { formatAmount, formatDuration, shortAddress } from "@/lib/format";
import { DESTINATIONS, SIGNAL_KINDS, kindLabel, maskPhrase } from "@/lib/language";

const STEPS = [
  "What do you want to protect?",
  "What should Sentra watch for?",
  "What should happen?",
  "Where should your funds go?",
  "Review your rule",
  "Confirm protection",
];

const DURATIONS = [
  { id: "none", label: "Until I turn it off", seconds: 0 },
  { id: "7", label: "7 days", seconds: 7 * 86400 },
  { id: "30", label: "30 days", seconds: 30 * 86400 },
  { id: "90", label: "90 days", seconds: 90 * 86400 },
];

export default function ProtectPage() {
  return (
    <RequireWallet purpose="A protection rule covers funds that belong to your wallet.">
      <Wizard />
    </RequireWallet>
  );
}

function Wizard() {
  const { address } = useConnection();
  const balances = useBalances(address);
  const protocols = useProtocols();
  const settings = useVaultSettings();

  const [step, setStep] = useState(0);
  const [tokenIndex, setTokenIndex] = useState<number>();
  const [protocolId, setProtocolId] = useState<Hex>();
  const [mask, setMask] = useState(1);
  const [shareMode, setShareMode] = useState<"all" | "part">("all");
  const [sharePct, setSharePct] = useState("50");
  const [limit, setLimit] = useState("");
  const [destKind, setDestKind] = useState(0);
  const [destAddress, setDestAddress] = useState("");
  const [duration, setDuration] = useState("none");
  const [createdRuleId, setCreatedRuleId] = useState<bigint>();
  const tx = useTx();

  const token = tokenIndex !== undefined ? balances.data?.[tokenIndex] : undefined;
  const protocol = protocols.data?.find((p) => p.id === protocolId);

  // ---- validation
  const pct = Number(sharePct);
  const shareBps = shareMode === "all" ? 10_000 : Math.round(pct * 100);
  const shareError = shareMode === "part" && (!(pct > 0) || pct > 100 || Number.isNaN(pct)) ? "Enter a percentage between 0.01 and 100." : undefined;
  let maxAmount = 0n;
  let limitError: string | undefined;
  if (limit && token) {
    try {
      maxAmount = parseUnits(limit, token.token.decimals);
      if (maxAmount === 0n) limitError = "Leave empty for no limit, or enter an amount above zero.";
    } catch {
      limitError = "Enter a number, like 500.";
    }
  }
  const destError =
    destKind === 2 && destAddress && !isAddress(destAddress)
      ? "That doesn't look like a valid address."
      : destKind === 2 && destAddress && env.vault && destAddress.toLowerCase() === env.vault.toLowerCase()
        ? "Funds can't be sent back to the vault itself."
        : undefined;

  const canContinue = [
    token !== undefined,
    protocolId !== undefined && mask > 0,
    !shareError && !limitError,
    destKind !== 2 || (Boolean(destAddress) && !destError),
    true,
    true,
  ][step];

  // ---- derived words
  const shareWords =
    step < 2 && shareMode === "all" && !protocolId
      ? undefined
      : `${shareMode === "all" ? "all" : `${pct || 0}%`}${maxAmount > 0n && token ? `, up to ${limit} ${token.token.symbol},` : ""}`;
  const destWords =
    step < 3 && destKind === 0
      ? undefined
      : destKind === 0
        ? "your safe balance"
        : destKind === 1
          ? "your wallet"
          : destAddress && isAddress(destAddress)
            ? shortAddress(destAddress)
            : undefined;
  const estimate = useMemo(() => {
    if (!token) return 0n;
    let a = (token.active * BigInt(shareBps)) / 10_000n;
    if (maxAmount > 0n && a > maxAmount) a = maxAmount;
    return a;
  }, [token, shareBps, maxAmount]);

  const expiresAt = (() => {
    const d = DURATIONS.find((x) => x.id === duration)!;
    return d.seconds ? BigInt(Math.floor(Date.now() / 1000) + d.seconds) : 0n;
  })();

  if (balances.isLoading || protocols.isLoading) return <Loading what="Loading your balances and supported protocols" />;
  if (balances.error) return <LoadError error={balances.error} />;
  if (protocols.error) return <LoadError error={protocols.error} />;

  const activate = async () => {
    if (!token || !protocolId) return;
    const receipt = await tx.run({
      chainId: vaultChain.id,
      address: env.vault!,
      abi: sentraVaultAbi,
      functionName: "createRule",
      args: [
        token.token.address,
        protocolId,
        mask,
        shareBps,
        maxAmount,
        destKind,
        destKind === 2 ? (getAddress(destAddress) as Address) : "0x0000000000000000000000000000000000000000",
        expiresAt,
      ],
    });
    if (receipt?.status === "success") {
      for (const log of receipt.logs) {
        try {
          const decoded = decodeEventLog({ abi: sentraVaultAbi, data: log.data, topics: log.topics });
          if (decoded.eventName === "RuleActivated") setCreatedRuleId(decoded.args.ruleId);
        } catch {
          /* other contract's log */
        }
      }
    }
  };

  if (createdRuleId !== undefined) return <Activated ruleId={createdRuleId} hash={tx.hash} />;

  return (
    <div className="grid gap-10 md:grid-cols-[minmax(0,6fr)_minmax(0,4fr)] md:gap-16">
      <div className="order-2 md:order-1">
        <p className="text-s font-bold text-ash">
          Step {step + 1} of {STEPS.length}
        </p>
        <h1 className="mt-1 text-l font-bold">{STEPS[step]}</h1>

        <div className="mt-8">
          {step === 0 && (
            <fieldset className="grid gap-2">
              <legend className="sr-only">Asset to protect</legend>
              {balances.data!.map((b, i) => (
                <Choice
                  key={b.token.symbol}
                  name="token"
                  value={String(i)}
                  checked={tokenIndex === i}
                  onChange={() => setTokenIndex(i)}
                  title={`${b.token.symbol} in your vault`}
                  description={`${b.token.name}. Test token with no value.`}
                  aside={`${formatAmount(b.active, b.token.decimals, b.token.precision)} active`}
                />
              ))}
              {token && token.active === 0n && (
                <p className="mt-3 text-s">
                  You have no active {token.token.symbol} in your vault yet. The rule will still work once you deposit.{" "}
                  <Link href="/app/vault" className="font-bold">
                    Deposit now
                  </Link>
                </p>
              )}
            </fieldset>
          )}

          {step === 1 && (
            <div className="grid gap-10">
              <fieldset className="grid gap-2">
                <legend className="mb-3 font-bold">Which protocol?</legend>
                {protocols.data!.length === 0 && <p className="text-s">No protocols are listed yet.</p>}
                {protocols.data!.map((p) => (
                  <Choice
                    key={p.id}
                    name="protocol"
                    value={p.id}
                    checked={protocolId === p.id}
                    onChange={() => setProtocolId(p.id)}
                    title={p.name}
                    description={
                      p.status === 2
                        ? `Test protocol on Unichain Sepolia. Currently at risk: ${kindLabel(p.lastKind).toLowerCase()}.`
                        : "Test protocol on Unichain Sepolia. Operating normally."
                    }
                  />
                ))}
              </fieldset>
              <fieldset className="grid gap-2">
                <legend className="mb-3 font-bold">Act when it…</legend>
                {SIGNAL_KINDS.map((k) => (
                  <Choice
                    key={k.id}
                    type="checkbox"
                    name="kind"
                    value={String(k.id)}
                    checked={(mask & (1 << k.id)) !== 0}
                    onChange={() => setMask((m) => m ^ (1 << k.id))}
                    title={k.phrase}
                    description={k.detail}
                  />
                ))}
                {mask === 0 && <p className="mt-2 text-s font-bold">Choose at least one.</p>}
              </fieldset>
            </div>
          )}

          {step === 2 && (
            <div className="grid gap-8">
              <fieldset className="grid gap-2">
                <legend className="mb-3 font-bold">How much of your active {token?.token.symbol} should move?</legend>
                <Choice name="share" value="all" checked={shareMode === "all"} onChange={() => setShareMode("all")} title="All of it" description="Everything in your active balance at that moment." />
                <Choice name="share" value="part" checked={shareMode === "part"} onChange={() => setShareMode("part")} title="Part of it" description="A percentage of your active balance at that moment." />
              </fieldset>
              {shareMode === "part" && (
                <Field label="Percentage" inputMode="decimal" value={sharePct} onChange={(e) => setSharePct(e.target.value.trim())} suffix="%" error={shareError} />
              )}
              <Field
                label="Limit per action (optional)"
                inputMode="decimal"
                placeholder="No limit"
                value={limit}
                onChange={(e) => setLimit(e.target.value.trim())}
                suffix={token?.token.symbol}
                error={limitError}
                hint="Sentra will never move more than this in a single protective action."
              />
              {token && (
                <p className="text-s">
                  If it happened right now, Sentra would move{" "}
                  <strong className="tabular">
                    {formatAmount(estimate, token.token.decimals, token.token.precision)} {token.token.symbol}
                  </strong>
                  .
                </p>
              )}
            </div>
          )}

          {step === 3 && (
            <div className="grid gap-6">
              <fieldset className="grid gap-2">
                <legend className="sr-only">Destination</legend>
                {DESTINATIONS.map((d) => (
                  <Choice key={d.id} name="dest" value={String(d.id)} checked={destKind === d.id} onChange={() => setDestKind(d.id)} title={d.short} description={d.detail} />
                ))}
              </fieldset>
              {destKind === 2 && (
                <Field
                  label="Destination address on Base Sepolia"
                  placeholder="0x…"
                  value={destAddress}
                  onChange={(e) => setDestAddress(e.target.value.trim())}
                  error={destError}
                  hint="Double-check this address. Sentra will send funds here without asking again."
                  spellCheck={false}
                  autoComplete="off"
                />
              )}
            </div>
          )}

          {step === 4 && token && protocol && (
            <div className="grid gap-10">
              <dl className="grid gap-5 sm:grid-cols-2">
                <Detail label="Protects">{token.token.symbol} in your active balance</Detail>
                <Detail label="Watches">{protocol.name}, on Unichain Sepolia</Detail>
                <Detail label="Acts when it">{maskPhrase(mask)}</Detail>
                <Detail label="Moves">
                  {shareMode === "all" ? "All" : `${pct}%`} of your active balance
                  {maxAmount > 0n ? `, never more than ${limit} ${token.token.symbol} per action` : ""}
                </Detail>
                <Detail label="Sends funds to">
                  {destKind === 2 ? <span className="break-all">{destAddress}</span> : DESTINATIONS[destKind].short}
                </Detail>
                <Detail label="Right now that would be">
                  <span className="tabular">
                    {formatAmount(estimate, token.token.decimals, token.token.precision)} {token.token.symbol}
                  </span>
                </Detail>
              </dl>
              <fieldset className="grid gap-2">
                <legend className="mb-3 font-bold">How long should this rule last?</legend>
                {DURATIONS.map((d) => (
                  <Choice key={d.id} name="duration" value={d.id} checked={duration === d.id} onChange={() => setDuration(d.id)} title={d.label} />
                ))}
              </fieldset>
              <div>
                <p className="font-bold">Good to know</p>
                <ul className="mt-2 grid list-disc gap-2 pl-5 text-s">
                  <li>The rule only reacts to events that happen after you activate it.</li>
                  <li>
                    If a protection action reaches your vault more than{" "}
                    {settings.data ? formatDuration(settings.data.maxCallbackDelay) : "an hour"} after the event, the vault
                    refuses it and leaves your funds where they are.
                  </li>
                  <li>The amount is worked out when the action arrives, from your active balance at that moment.</li>
                  <li>You can change or turn off the rule, and withdraw your funds, at any time.</li>
                  <li>Protection reacts to signals; it can&apos;t stop an exploit or guarantee your funds are saved.</li>
                </ul>
              </div>
            </div>
          )}

          {step === 5 && token && protocol && (
            <div className="grid gap-6">
              <p>
                You are authorising your Sentra vault to move up to the amount above from your active{" "}
                {token.token.symbol} to {destKind === 0 ? "your safe balance" : destKind === 1 ? "your wallet" : destAddress}{" "}
                if {protocol.name} {maskPhrase(mask)}. Nothing else.
              </p>
              <p className="text-s text-ash">
                Your wallet will ask you to confirm one transaction on Base Sepolia. It costs a small amount of test ETH.
              </p>
              <div>
                <Button variant="guard" onClick={activate} disabled={tx.busy}>
                  {tx.busy ? "Waiting…" : "Confirm protection"}
                </Button>
              </div>
              <TxStatus phase={tx.phase} hash={tx.hash} error={tx.error} chainId={vaultChain.id} successText="Rule saved in your vault." />
            </div>
          )}
        </div>

        <div className="mt-10 flex flex-wrap items-center gap-3">
          {step > 0 && (
            <Button variant="paper" className="bg-mist! hover:bg-sage!" onClick={() => setStep((s) => s - 1)} disabled={tx.busy}>
              Back
            </Button>
          )}
          {step < STEPS.length - 1 && (
            <Button variant="ink" onClick={() => setStep((s) => s + 1)} disabled={!canContinue}>
              {step === 3 ? "Review" : step === 4 ? "Continue to confirm" : "Continue"}
            </Button>
          )}
        </div>
      </div>

      <aside className="order-1 md:order-2 md:sticky md:top-8 md:self-start">
        <div className="bg-mist p-6">
          <p className="text-s font-bold">Your rule so far</p>
          <div className="mt-3">
            <RuleSentence
              protocol={protocol?.name}
              trigger={step >= 1 || protocolId ? maskPhrase(mask) : undefined}
              share={step >= 2 ? shareWords : undefined}
              token={token?.token.symbol}
              destination={step >= 3 ? destWords : undefined}
            />
          </div>
        </div>
      </aside>
    </div>
  );
}

function Detail({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-s text-ash">{label}</dt>
      <dd className="font-bold">{children}</dd>
    </div>
  );
}

function Activated({ ruleId, hash }: { ruleId: bigint; hash?: string }) {
  const rule = useRule(ruleId);
  const protocols = useProtocols();
  const tracked = rule.data?.tracked;
  return (
    <div className="max-w-2xl">
      <h1 className="text-l font-bold">{tracked ? "Protection is active." : "Rule saved. Activating…"}</h1>
      <ol className="mt-8 grid gap-6">
        <li>
          <p className="flex items-center gap-2 font-bold text-guard">
            <span aria-hidden className="block h-2.5 w-2.5 bg-guard" /> Saved in your vault on Base Sepolia
          </p>
          {hash && <TxStatus phase="success" hash={hash} chainId={vaultChain.id} successText={`Rule ${ruleId} created.`} />}
        </li>
        <li>
          {rule.data ? <RuleStatusLabel rule={rule.data} withExplanation /> : <Loading what="Checking with Sentra's monitor" />}
          {!tracked && (
            <p className="mt-2 text-s text-ash">
              Sentra&apos;s monitor on Reactive Lasna learns about new rules by watching your vault. This page updates
              automatically.
            </p>
          )}
        </li>
      </ol>
      {rule.data && (
        <div className="mt-10 bg-mist p-6">
          <RuleSummary rule={rule.data} protocols={protocols.data} />
        </div>
      )}
      <div className="mt-10 flex flex-wrap gap-3">
        <ButtonLink href={`/app/rules/${ruleId}`} variant="ink">
          View rule
        </ButtonLink>
        <ButtonLink href="/app" variant="paper" className="bg-mist! hover:bg-sage!">
          Back to overview
        </ButtonLink>
      </div>
      {!rule.data && !rule.isLoading && (
        <Message title="Couldn't read the new rule yet.">The network may still be catching up. Refresh in a moment.</Message>
      )}
    </div>
  );
}
