"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { decodeEventLog, getAddress, isAddress, parseUnits, type Address, type Hex } from "viem";
import { useConnection } from "wagmi";
import { sentraVaultAbi } from "@/abi/SentraVault";
import { RULE_STATE_COPY, ruleState } from "@/components/app/RuleStatus";
import { RuleSummary } from "@/components/app/RuleSummary";
import { LoadError, Loading, Message, RequireWallet, StatusIcon } from "@/components/app/States";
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
  "Which money do you want to protect?",
  "What should Sentra watch for?",
  "What should happen?",
  "Where should your money go?",
  "Review and turn on",
];

const DURATIONS = [
  { id: "none", label: "Until I turn it off", seconds: 0 },
  { id: "7", label: "For 7 days", seconds: 7 * 86400 },
  { id: "30", label: "For 30 days", seconds: 30 * 86400 },
  { id: "90", label: "For 90 days", seconds: 90 * 86400 },
];

export default function ProtectPage() {
  return (
    <RequireWallet purpose="Connect your wallet to set up protection for the money you keep in Sentra.">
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
  const [useLimit, setUseLimit] = useState(false);
  const [limit, setLimit] = useState("");
  const [destKind, setDestKind] = useState(0);
  const [destAddress, setDestAddress] = useState("");
  const [duration, setDuration] = useState("none");
  const [createdRuleId, setCreatedRuleId] = useState<bigint>();
  const tx = useTx();

  const token = tokenIndex !== undefined ? balances.data?.[tokenIndex] : undefined;
  const protocol = protocols.data?.find((p) => p.id === protocolId);

  // ---- checks
  const pct = Number(sharePct);
  const shareBps = shareMode === "all" ? 10_000 : Math.round(pct * 100);
  const shareError = shareMode === "part" && (!(pct > 0) || pct > 100 || Number.isNaN(pct)) ? "Pick a number between 1 and 100." : undefined;
  let maxAmount = 0n;
  let limitError: string | undefined;
  if (useLimit && limit && token) {
    try {
      maxAmount = parseUnits(limit, token.token.decimals);
      if (maxAmount === 0n) limitError = "Enter an amount above zero.";
    } catch {
      limitError = "Enter a number, like 500.";
    }
  }
  if (useLimit && !limit) limitError = "Enter an amount, or switch the limit off.";
  const destError =
    destKind === 2 && destAddress && !isAddress(destAddress)
      ? "That doesn't look like a wallet address. It should start with 0x and be 42 characters long."
      : destKind === 2 && destAddress && env.vault && destAddress.toLowerCase() === env.vault.toLowerCase()
        ? "That's Sentra's own address. Please use a wallet you control."
        : undefined;

  const canContinue = [
    token !== undefined,
    protocolId !== undefined && mask > 0,
    !shareError && !(useLimit && limitError),
    destKind !== 2 || (Boolean(destAddress) && !destError),
    true,
  ][step];

  // ---- words for the live sentence
  const shareWords = `${shareMode === "all" ? "all" : `${pct || 0}%`}${maxAmount > 0n && token ? ` (up to ${limit})` : ""}`;
  const destWords =
    destKind === 0 ? "your safe balance" : destKind === 1 ? "your wallet" : destAddress && isAddress(destAddress) ? shortAddress(destAddress) : undefined;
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

  if (balances.isLoading || protocols.isLoading) return <Loading what="Getting things ready" />;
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
          /* a log from another contract */
        }
      }
    }
  };

  if (createdRuleId !== undefined) return <Activated ruleId={createdRuleId} />;

  const sentence = (
    <RuleSentence
      size="m"
      protocol={protocol?.name}
      trigger={protocolId ? maskPhrase(mask) : undefined}
      share={step >= 2 ? shareWords : undefined}
      token={token?.token.symbol}
      destination={step >= 3 ? destWords : undefined}
    />
  );

  return (
    <div className={`grid gap-8 md:gap-14 ${step < 4 ? "md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]" : ""}`}>
      <div>
        {/* Progress */}
        <div className="flex items-center gap-4">
          {step > 0 ? (
            <button onClick={() => setStep((s) => s - 1)} disabled={tx.busy} className="-ml-2 rounded-md p-2 hover:bg-mint" aria-label="Go back a step">
              <ArrowLeft size={22} aria-hidden />
            </button>
          ) : (
            <Link href="/app" className="-ml-2 rounded-md p-2 hover:bg-mint" aria-label="Leave setup">
              <ArrowLeft size={22} aria-hidden />
            </Link>
          )}
          <div className={`flex flex-1 gap-1.5 ${step === 4 ? "md:max-w-[calc(60%-4.5rem)]" : ""}`} aria-hidden>
            {STEPS.map((_, i) => (
              <span key={i} className={`block h-2 flex-1 rounded-[3px] ${i <= step ? "bg-forest" : "bg-mint"}`} />
            ))}
          </div>
          <span className="text-s text-stone">
            {step + 1} of {STEPS.length}
          </span>
        </div>

        <h1 className="mt-8 text-l font-bold">{STEPS[step]}</h1>

        {/* The sentence fills in as you go. On phones it sits here; on larger screens, on the right. */}
        {step < 4 && <div className="mt-5 rounded-lg bg-mint p-5 md:hidden">{sentence}</div>}

        <div className="mt-8">
          {step === 0 && (
            <fieldset className="grid gap-2">
              <legend className="sr-only">Money to protect</legend>
              {balances.data!.map((b, i) => (
                <Choice
                  key={b.token.symbol}
                  name="token"
                  value={String(i)}
                  checked={tokenIndex === i}
                  onChange={() => setTokenIndex(i)}
                  title={b.token.symbol}
                  description={b.token.name}
                  aside={`${formatAmount(b.active, b.token.decimals, b.token.precision)} in Sentra`}
                />
              ))}
              {token && token.active === 0n && (
                <p className="mt-3">
                  You don&apos;t have any {token.token.symbol} in your main balance yet. That&apos;s fine: protection will
                  cover it once you{" "}
                  <Link href="/app/vault" className="font-bold text-forest">
                    add some
                  </Link>
                  .
                </p>
              )}
            </fieldset>
          )}

          {step === 1 && (
            <div className="grid gap-10">
              <fieldset className="grid gap-2">
                <legend className="mb-3 font-bold">Which protocol?</legend>
                {protocols.data!.length === 0 && <p>There aren&apos;t any protocols to watch yet.</p>}
                {protocols.data!.map((p) => (
                  <Choice
                    key={p.id}
                    name="protocol"
                    value={p.id}
                    checked={protocolId === p.id}
                    onChange={() => setProtocolId(p.id)}
                    title={p.name}
                    description={p.status === 2 ? `Having trouble right now: ${kindLabel(p.lastKind).toLowerCase()}` : "Running normally"}
                  />
                ))}
              </fieldset>
              <fieldset className="grid gap-2">
                <legend className="mb-3 font-bold">Step in when it…</legend>
                {SIGNAL_KINDS.map((k) => (
                  <Choice
                    key={k.id}
                    type="checkbox"
                    name="kind"
                    value={String(k.id)}
                    checked={(mask & (1 << k.id)) !== 0}
                    onChange={() => setMask((m) => m ^ (1 << k.id))}
                    title={k.phrase.charAt(0).toUpperCase() + k.phrase.slice(1)}
                    description={k.detail}
                  />
                ))}
                {mask === 0 && <p className="mt-2 font-bold">Pick at least one.</p>}
              </fieldset>
            </div>
          )}

          {step === 2 && (
            <div className="grid gap-10">
              <fieldset className="grid gap-2">
                <legend className="mb-3 font-bold">How much should Sentra move?</legend>
                <Choice name="share" value="all" checked={shareMode === "all"} onChange={() => setShareMode("all")} title="Everything" description={`All the ${token?.token.symbol ?? ""} in your main balance at that moment.`} />
                <Choice name="share" value="part" checked={shareMode === "part"} onChange={() => setShareMode("part")} title="Some of it" description="A percentage you choose." />
              </fieldset>
              {shareMode === "part" && (
                <Field label="Percentage" inputMode="decimal" value={sharePct} onChange={(e) => setSharePct(e.target.value.trim())} suffix="%" error={shareError} />
              )}
              <div className="grid gap-4">
                <Choice
                  type="checkbox"
                  name="limit"
                  value="limit"
                  checked={useLimit}
                  onChange={() => setUseLimit((u) => !u)}
                  title="Set a limit"
                  description="Never move more than a set amount at once."
                />
                {useLimit && (
                  <Field label="Most to move at once" inputMode="decimal" placeholder="500" value={limit} onChange={(e) => setLimit(e.target.value.trim())} suffix={token?.token.symbol} error={limit ? limitError : undefined} />
                )}
              </div>
              <fieldset className="grid gap-2">
                <legend className="mb-3 font-bold">How long should it last?</legend>
                {DURATIONS.map((d) => (
                  <Choice key={d.id} name="duration" value={d.id} checked={duration === d.id} onChange={() => setDuration(d.id)} title={d.label} />
                ))}
              </fieldset>
            </div>
          )}

          {step === 3 && (
            <div className="grid gap-6">
              <fieldset className="grid gap-2">
                <legend className="sr-only">Where your money goes</legend>
                {DESTINATIONS.map((d) => (
                  <Choice key={d.id} name="dest" value={String(d.id)} checked={destKind === d.id} onChange={() => setDestKind(d.id)} title={d.short} description={d.detail} />
                ))}
              </fieldset>
              {destKind === 2 && (
                <Field
                  label="Wallet address"
                  placeholder="0x…"
                  value={destAddress}
                  onChange={(e) => setDestAddress(e.target.value.trim())}
                  error={destError}
                  hint="Please double-check it. Sentra will send money here without asking again."
                  spellCheck={false}
                  autoComplete="off"
                />
              )}
            </div>
          )}

          {step === 4 && token && protocol && (
            <div className="grid gap-10 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] md:gap-14">
              <div>
                <div className="rounded-lg bg-fern p-6 md:p-8">
                  <p className="font-bold">Your protection</p>
                  <div className="mt-3">
                    <RuleSentence
                      on="fern"
                      protocol={protocol.name}
                      trigger={maskPhrase(mask)}
                      share={shareWords}
                      token={token.token.symbol}
                      destination={destWords}
                    />
                  </div>
                  <dl className="mt-8 grid gap-3 sm:grid-cols-3">
                    <Fact label="If it happened now">
                      {formatAmount(estimate, token.token.decimals, token.token.precision)} {token.token.symbol}
                    </Fact>
                    <Fact label="Goes to">{destKind === 2 ? shortAddress(destAddress) : DESTINATIONS[destKind].short}</Fact>
                    <Fact label="Lasts">{DURATIONS.find((d) => d.id === duration)!.label.replace("For ", "")}</Fact>
                  </dl>
                </div>
                <div className="mt-8">
                  <Button onClick={activate} disabled={tx.busy} className="w-full sm:w-auto">
                    {tx.busy ? "Waiting for your wallet…" : "Turn on protection"}
                  </Button>
                  <p className="mt-3 text-s text-stone">Your wallet will ask you to approve this. It costs a tiny network fee in test ETH.</p>
                  <TxStatus phase={tx.phase} hash={tx.hash} error={tx.error} chainId={vaultChain.id} successText="Saved. Getting Sentra ready to watch…" />
                </div>
              </div>

              <div className="grid content-start gap-8 md:order-none">
                <div>
                  <p className="font-bold">What you&apos;re allowing</p>
                  <p className="mt-2">
                    If {protocol.name} {maskPhrase(mask)}, your Sentra vault may move up to the amount shown from your main{" "}
                    {token.token.symbol} balance to {destKind === 2 ? <span className="break-all">{destAddress}</span> : DESTINATIONS[destKind].phrase}.
                    Nothing else.
                  </p>
                </div>
                <div>
                  <p className="font-bold">Good to know</p>
                  <ul className="mt-2 grid list-disc gap-1.5 pl-5">
                    <li>It only reacts to problems that start after you turn it on.</li>
                    <li>
                      If Sentra&apos;s request takes longer than {settings.data ? formatDuration(settings.data.maxCallbackDelay) : "an hour"} to arrive,
                      your vault turns it down and leaves your money where it is.
                    </li>
                    <li>You can change it, turn it off or take your money out at any time.</li>
                    <li>Sentra reacts to warnings. It can&apos;t stop a hack or promise your money will be saved.</li>
                  </ul>
                </div>
              </div>
            </div>
          )}
        </div>

        {step < 4 && (
          <div className="mt-10">
            <Button onClick={() => setStep((s) => s + 1)} disabled={!canContinue} className="w-full sm:w-auto">
              {step === 3 ? "Review" : "Continue"}
            </Button>
          </div>
        )}
      </div>

      {step < 4 && (
        <aside className="hidden md:sticky md:top-8 md:block md:self-start">
          <div className="rounded-lg bg-mint p-6">
            <p className="font-bold text-stone">Your protection so far</p>
            <div className="mt-3">{sentence}</div>
          </div>
        </aside>
      )}
    </div>
  );
}

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="rounded-md bg-ivory px-4 py-3">
      <dt className="text-s">{label}</dt>
      <dd className="font-bold tabular">{children}</dd>
    </div>
  );
}

function Activated({ ruleId }: { ruleId: bigint }) {
  const rule = useRule(ruleId);
  const protocols = useProtocols();
  const state = rule.data ? ruleState(rule.data) : undefined;
  const ready = state === "active";
  return (
    <div className="mx-auto max-w-2xl">
      <StatusIcon tone={ready ? "good" : "working"} size="l" />
      <h1 className="mt-5 text-xl font-bold">{ready ? "You're all set." : "Almost there."}</h1>
      <p className="mt-4">
        {ready
          ? "Your money is protected. Sentra is keeping an eye on things."
          : state
            ? RULE_STATE_COPY[state].explanation
            : "Your protection is saved. Checking that Sentra is ready to watch…"}
      </p>
      {!ready && <p className="mt-2 text-stone">You can leave this page. It updates on its own.</p>}
      {rule.data && (
        <div className="mt-10 rounded-lg bg-mint p-6">
          <RuleSummary rule={rule.data} protocols={protocols.data} />
        </div>
      )}
      {!rule.data && !rule.isLoading && (
        <div className="mt-10">
          <Message title="We can't see your new protection yet.">The network may still be catching up. Check again in a moment.</Message>
        </div>
      )}
      <div className="mt-10 flex flex-wrap gap-3">
        <ButtonLink href="/app">Go to home</ButtonLink>
        <ButtonLink href={`/app/rules/${ruleId}`} variant="secondary">
          See this protection
        </ButtonLink>
      </div>
    </div>
  );
}
