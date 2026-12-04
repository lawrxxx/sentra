"use client";

import { ArrowLeft, Check } from "lucide-react";
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { decodeEventLog, getAddress, isAddress, parseUnits, type Address, type Hex } from "viem";
import { useConnection } from "wagmi";
import { sentraVaultAbi } from "@/abi/SentraVault";
import { HowItWorks } from "@/components/app/HowItWorks";
import { RULE_STATE_COPY, ruleState } from "@/components/app/RuleStatus";
import { ProtectionFlow, ruleParts } from "@/components/app/RuleSummary";
import { Empty, LoadError, Loading, PageHeader, TextLink, WalletGate } from "@/components/app/States";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Choice } from "@/components/ui/Choice";
import { Field } from "@/components/ui/Field";
import { RuleSentence } from "@/components/ui/RuleSentence";
import { StatusIcon } from "@/components/ui/Status";
import { TxStatus } from "@/components/ui/TxStatus";
import { vaultChain } from "@/config/chains";
import { env } from "@/config/env";
import { useBalances, useProtocols, useRule, useVaultSettings } from "@/hooks/useSentra";
import { useTx } from "@/hooks/useTx";
import { formatAmount, formatDuration, shortAddress } from "@/lib/format";
import { DESTINATIONS, SIGNAL_KINDS, kindLabel, maskPhrase } from "@/lib/language";

const STEPS = [
  { short: "Money", title: "Which money do you want to protect?" },
  { short: "Watch", title: "What should Sentra watch for?" },
  { short: "Amount", title: "How much should it move?" },
  { short: "Destination", title: "Where should your money go?" },
  { short: "Review", title: "Check it over, then turn it on" },
];

const DURATIONS = [
  { id: "none", label: "Until I turn it off", seconds: 0 },
  { id: "7", label: "For 7 days", seconds: 7 * 86400 },
  { id: "30", label: "For 30 days", seconds: 30 * 86400 },
  { id: "90", label: "For 90 days", seconds: 90 * 86400 },
];

export default function ProtectPage() {
  return (
    <WalletGate
      unlocks="Connect your wallet to set up protection for the money you keep in Sentra."
      preview={
        <>
          <PageHeader title="Set up protection" back={{ href: "/app/rules", label: "Protect" }}>
            Five short steps. You&apos;ll see exactly what you&apos;re agreeing to before anything is saved.
          </PageHeader>
          <HowItWorks />
        </>
      }
    >
      <Wizard />
    </WalletGate>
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

  // ---- words for the live preview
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

  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  const flow = {
    protocol: protocol?.name,
    trigger: protocolId ? maskPhrase(mask) : undefined,
    share: step >= 2 ? shareWords : undefined,
    token: token?.token.symbol,
    destination: step >= 3 && destWords ? cap(destWords) : undefined,
  };
  const review = step === 4 && token && protocol;

  return (
    <div>
      {/* Progress */}
      <div className="flex items-center gap-3">
        {step > 0 ? (
          <button onClick={() => setStep((s) => s - 1)} disabled={tx.busy} className="-ml-2 rounded-sm p-2 text-muted hover:bg-slate hover:text-fg" aria-label="Go back a step">
            <ArrowLeft size={20} aria-hidden />
          </button>
        ) : (
          <Link href="/app/rules" className="-ml-2 rounded-sm p-2 text-muted hover:bg-slate hover:text-fg" aria-label="Leave setup">
            <ArrowLeft size={20} aria-hidden />
          </Link>
        )}
        <ol className="flex flex-1 gap-1.5" aria-label="Progress">
          {STEPS.map((s, i) => (
            <li key={s.short} className="flex-1" aria-current={i === step ? "step" : undefined}>
              <span aria-hidden className={`block h-1 rounded-full ${i <= step ? "bg-lime" : "bg-slate"}`} />
              <span className={`mt-2 hidden text-s md:block ${i === step ? "font-bold text-fg" : "text-muted"}`}>
                {i < step && <Check size={13} strokeWidth={3} aria-hidden className="mr-1 inline text-lime" />}
                {s.short}
              </span>
              <span className="sr-only">
                {s.short}
                {i < step ? " (done)" : i === step ? " (current step)" : ""}
              </span>
            </li>
          ))}
        </ol>
        <span className="text-s text-muted md:hidden">
          {step + 1} of {STEPS.length}
        </span>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,7fr)_minmax(18rem,4fr)] lg:gap-12">
        <div className="min-w-0">
          <h1 className="display text-xl">{STEPS[step].title}</h1>

          {/* On phones the preview sits just under the question; on desktop it's on the right. */}
          {step < 4 && (
            <div className="mt-4 rounded-sm bg-navy px-4 py-3 text-s lg:hidden">
              <span className="eyebrow block">So far</span>
              <RuleSentence protocol={flow.protocol} trigger={flow.trigger} share={flow.share} token={flow.token} destination={step >= 3 ? destWords : undefined} />
            </div>
          )}

          <div className="mt-7">
            {step === 0 && (
              <fieldset className="grid gap-1.5">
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
                  <p className="mt-3 text-s text-muted">
                    You don&apos;t have any {token.token.symbol} in your main balance yet. That&apos;s fine: protection will cover it once you{" "}
                    <TextLink href="/app/vault">add some</TextLink>.
                  </p>
                )}
              </fieldset>
            )}

            {step === 1 && (
              <div className="grid gap-8">
                <Group legend="Which protocol?">
                  {protocols.data!.length === 0 && <p className="text-muted">There aren&apos;t any protocols to watch yet.</p>}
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
                </Group>
                <Group legend="Step in when it…" note={mask === 0 ? "Pick at least one." : undefined}>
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
                </Group>
              </div>
            )}

            {step === 2 && (
              <div className="grid gap-8">
                <Group legend="How much should Sentra move?">
                  <Choice
                    name="share"
                    value="all"
                    checked={shareMode === "all"}
                    onChange={() => setShareMode("all")}
                    title="Everything"
                    description={`All the ${token?.token.symbol ?? ""} in your main balance at that moment.`}
                  />
                  <Choice name="share" value="part" checked={shareMode === "part"} onChange={() => setShareMode("part")} title="Some of it" description="A percentage you choose." />
                  {shareMode === "part" && (
                    <div className="mt-2 max-w-xs">
                      <Field label="Percentage" inputMode="decimal" value={sharePct} onChange={(e) => setSharePct(e.target.value.trim())} suffix="%" error={shareError} />
                    </div>
                  )}
                </Group>
                <Group legend="Optional limit">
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
                    <div className="mt-2 max-w-xs">
                      <Field
                        label="Most to move at once"
                        inputMode="decimal"
                        placeholder="500"
                        value={limit}
                        onChange={(e) => setLimit(e.target.value.trim())}
                        suffix={token?.token.symbol}
                        error={limit ? limitError : undefined}
                      />
                    </div>
                  )}
                </Group>
                <Group legend="How long should it last?">
                  <div className="grid gap-1.5 sm:grid-cols-2">
                    {DURATIONS.map((d) => (
                      <Choice key={d.id} name="duration" value={d.id} checked={duration === d.id} onChange={() => setDuration(d.id)} title={d.label} />
                    ))}
                  </div>
                </Group>
              </div>
            )}

            {step === 3 && (
              <div className="grid gap-5">
                <fieldset className="grid gap-1.5">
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

            {review && (
              <div className="grid gap-8">
                <div className="rounded-md bg-navy px-4 py-5 sm:px-6">
                  <ProtectionFlow layout="grid" parts={flow} />
                  <dl className="mt-5 grid gap-4 px-1 sm:grid-cols-3">
                    <ReviewFact label="If it happened now">
                      {formatAmount(estimate, token.token.decimals, token.token.precision)} {token.token.symbol}
                    </ReviewFact>
                    <ReviewFact label="Limit">{maxAmount > 0n ? `${limit} ${token.token.symbol} at once` : "No limit"}</ReviewFact>
                    <ReviewFact label="Lasts">{DURATIONS.find((d) => d.id === duration)!.label.replace("For ", "")}</ReviewFact>
                  </dl>
                </div>
                <div className="grid gap-6 sm:grid-cols-2">
                  <div>
                    <h2 className="font-bold">What you&apos;re allowing</h2>
                    <p className="mt-1 text-s text-muted">
                      If {protocol.name} {maskPhrase(mask)}, your Sentra vault may move up to the amount shown from your main {token.token.symbol} balance to{" "}
                      {destKind === 2 ? <span className="break-all">{destAddress}</span> : DESTINATIONS[destKind].phrase}. Nothing else.
                    </p>
                  </div>
                  <div>
                    <h2 className="font-bold">Good to know</h2>
                    <ul className="mt-1 grid list-disc gap-1 pl-4 text-s text-muted">
                      <li>It only reacts to problems that start after you turn it on.</li>
                      <li>
                        If Sentra&apos;s request takes longer than {settings.data ? formatDuration(settings.data.maxCallbackDelay) : "an hour"} to arrive, your vault
                        turns it down and leaves your money where it is.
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
            <div className="mt-8">
              <Button onClick={() => setStep((s) => s + 1)} disabled={!canContinue} className="w-full sm:w-auto sm:min-w-40">
                {step === 3 ? "Review" : "Continue"}
              </Button>
            </div>
          )}
        </div>

        {/* Right column: the live preview while choosing, the confirm panel on review. */}
        <aside className={`lg:sticky lg:top-10 lg:self-start ${review ? "" : "hidden lg:block"}`}>
          {review ? (
            <div className="rounded-md bg-lime px-5 py-6 text-night on-lime sm:px-6">
              <p className="text-s opacity-80">Ready when you are</p>
              <p className="display mt-1 text-l">Turn on protection for {token.token.symbol}</p>
              <p className="mt-2 text-s opacity-90">Your wallet will ask you to approve this. It costs a tiny network fee in test ETH.</p>
              <button
                onClick={activate}
                disabled={tx.busy}
                className="mt-5 inline-flex min-h-12 w-full items-center justify-center rounded-sm bg-night px-5 font-bold text-fg hover:bg-navy active:translate-y-px disabled:cursor-not-allowed disabled:opacity-70"
              >
                {tx.busy ? "Waiting for your wallet…" : "Turn on protection"}
              </button>
              <div className="text-fg">
                <TxStatus phase={tx.phase} hash={tx.hash} error={tx.error} chainId={vaultChain.id} successText="Saved. Getting Sentra ready to watch…" />
              </div>
            </div>
          ) : (
            <div className="rounded-md bg-navy px-5 py-5">
              <p className="eyebrow">Your protection so far</p>
              <div className="mt-2 text-l">
                <RuleSentence protocol={flow.protocol} trigger={flow.trigger} share={flow.share} token={flow.token} destination={step >= 3 ? destWords : undefined} />
              </div>
              <div className="mt-5">
                <ProtectionFlow parts={flow} stacked />
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

function Group({ legend, note, children }: { legend: string; note?: string; children: ReactNode }) {
  return (
    <fieldset className="grid gap-1.5">
      <legend className="mb-2 font-bold">{legend}</legend>
      {children}
      {note && <p className="mt-1 text-s font-bold text-coral">{note}</p>}
    </fieldset>
  );
}

function ReviewFact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="eyebrow">{label}</dt>
      <dd className="tabular mt-0.5 font-bold">{children}</dd>
    </div>
  );
}

function Activated({ ruleId }: { ruleId: bigint }) {
  const rule = useRule(ruleId);
  const protocols = useProtocols();
  const state = rule.data ? ruleState(rule.data) : undefined;
  const ready = state === "active";
  return (
    <div className="mx-auto max-w-2xl py-4">
      <span className={`inline-flex rounded-full ${ready ? "animate-settle" : ""}`}>
        <StatusIcon tone={ready ? "good" : "working"} size="l" />
      </span>
      <h1 className="display mt-5 text-xl">{ready ? "You're all set." : "Almost there."}</h1>
      <p className="mt-3">
        {ready
          ? "Your money is protected. Sentra is keeping an eye on things."
          : state
            ? RULE_STATE_COPY[state].explanation
            : "Your protection is saved. Checking that Sentra is ready to watch…"}
      </p>
      {!ready && <p className="mt-1 text-s text-muted">You can leave this page. It updates on its own.</p>}
      {rule.data && (
        <div className="mt-8 rounded-md bg-navy px-4 py-5 sm:px-6">
          <ProtectionFlow parts={ruleParts(rule.data, protocols.data)} />
        </div>
      )}
      {!rule.data && !rule.isLoading && (
        <div className="mt-8">
          <Empty title="We can't see your new protection yet.">The network may still be catching up. Check again in a moment.</Empty>
        </div>
      )}
      <div className="mt-8 flex flex-wrap gap-2">
        <ButtonLink href="/app">Go to home</ButtonLink>
        <ButtonLink href={`/app/rules/${ruleId}`} variant="secondary">
          See this protection
        </ButtonLink>
      </div>
    </div>
  );
}
