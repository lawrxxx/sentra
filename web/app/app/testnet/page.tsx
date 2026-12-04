"use client";

import { useQuery } from "@tanstack/react-query";
import { Check, ChevronDown, FlaskConical, Radio } from "lucide-react";
import { useState, type ReactNode } from "react";
import type { Hex } from "viem";
import { useConnection } from "wagmi";
import { mockRiskProtocolAbi } from "@/abi/MockRiskProtocol";
import { sentraTestTokenAbi } from "@/abi/SentraTestToken";
import { MoneyForm } from "@/components/app/MoneyForm";
import { isOn, ruleState } from "@/components/app/RuleStatus";
import { LoadError, Loading, PageHeader, WalletGate } from "@/components/app/States";
import { buildTimeline, Timeline } from "@/components/app/Timeline";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Choice } from "@/components/ui/Choice";
import { Segmented } from "@/components/ui/Segmented";
import { TxStatus } from "@/components/ui/TxStatus";
import { addressUrl, networks, originChain, reactiveChain, vaultChain } from "@/config/chains";
import { env } from "@/config/env";
import { useBalances, useIncidents, useProtocols, type TokenBalance } from "@/hooks/useSentra";
import { useTx } from "@/hooks/useTx";
import { originClient, reactiveClient, vaultClient } from "@/lib/clients";
import { formatAmount, formatTime, shortAddress } from "@/lib/format";
import { SIGNAL_KINDS, kindLabel } from "@/lib/language";

const STEP_TITLES = [
  "Get test ETH for network fees",
  "Grab free test tokens",
  "Add them to Sentra",
  "Set up protection",
  "Cause a problem",
  "Watch Sentra step in",
];

export default function TestnetPage() {
  return (
    <>
      <PageHeader title="Try Sentra">
        See protection work from start to finish, with free test tokens and demo protocols you can cause trouble for. About five minutes.
      </PageHeader>
      <div className="mb-8 grid gap-2 sm:grid-cols-2">
        <p className="flex items-start gap-3 rounded-sm bg-navy px-4 py-3.5 text-s">
          <FlaskConical size={18} aria-hidden className="mt-0.5 shrink-0 text-amber" />
          <span>
            <span className="block font-bold">Pretend</span>
            <span className="text-muted">The protocols are demos, and the tokens are free test tokens with no value.</span>
          </span>
        </p>
        <p className="flex items-start gap-3 rounded-sm bg-navy px-4 py-3.5 text-s">
          <Radio size={18} aria-hidden className="mt-0.5 shrink-0 text-lime" />
          <span>
            <span className="block font-bold">Real</span>
            <span className="text-muted">Every step is a real transaction on public test networks, and Sentra reacts exactly as it would for real.</span>
          </span>
        </p>
      </div>
      <WalletGate
        unlocks="Connect your wallet to start. Everything here uses free test tokens with no real value."
        preview={
          <ol className="grid gap-1">
            {STEP_TITLES.map((t, i) => (
              <li key={t} className="flex items-center gap-3.5 rounded-sm bg-navy px-4 py-3.5">
                <span aria-hidden className="flex h-7 w-7 items-center justify-center rounded-full bg-slate text-s font-bold text-muted">
                  {i + 1}
                </span>
                <span className="text-muted">{t}</span>
              </li>
            ))}
          </ol>
        }
      >
        <Guide />
      </WalletGate>
    </>
  );
}

function Guide() {
  const { address } = useConnection();
  const balances = useBalances(address);
  const incidents = useIncidents(address);
  const rules = incidents.rules;
  const gas = useQuery({
    queryKey: ["gas", address],
    enabled: Boolean(address),
    refetchInterval: 15_000,
    queryFn: async () => {
      const [base, uni] = await Promise.all([vaultClient().getBalance({ address: address! }), originClient().getBalance({ address: address! })]);
      return { base, uni };
    },
  });

  const activeRules = (rules.data ?? []).filter((r) => ruleState(r) === "active");
  const done = [
    Boolean(gas.data && gas.data.base > 0n && gas.data.uni > 0n),
    Boolean(balances.data?.some((b) => b.wallet > 0n || b.active > 0n || b.safe > 0n)),
    Boolean(balances.data?.some((b) => b.active > 0n || b.safe > 0n)),
    activeRules.length > 0,
    (incidents.data ?? []).length > 0,
    (incidents.data ?? []).some((i) => ["completed", "recovered", "failed", "skipped", "missed"].includes(i.stage)),
  ];
  const current = done.findIndex((d) => !d);
  const [open, setOpen] = useState<number | null>(null);
  const shown = open ?? (current === -1 ? 5 : current);
  const completed = done.filter(Boolean).length;

  const bodies: ReactNode[] = [
    <GasStep key="gas" base={gas.data?.base} uni={gas.data?.uni} />,
    <FaucetStep key="faucet" balances={balances} />,
    <DepositStep key="deposit" balances={balances.data} />,
    <ProtectStep key="protect" hasRule={activeRules.length > 0} pending={(rules.data ?? []).some((r) => isOn(r) && ruleState(r) !== "active")} />,
    <Simulate key="simulate" watched={activeRules.map((r) => r.protocolId)} />,
    <WatchStep key="watch" incidents={incidents} />,
  ];

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,7fr)_minmax(16rem,3fr)]">
      <ol className="grid content-start gap-1.5">
        {STEP_TITLES.map((title, i) => {
          const expanded = shown === i;
          return (
            <li key={title} className={`rounded-md ${expanded ? "bg-navy" : ""}`}>
              <h2>
                <button
                  onClick={() => setOpen(expanded ? -1 : i)}
                  aria-expanded={expanded}
                  className={`flex w-full items-center gap-3.5 rounded-md px-4 py-3.5 text-left ${expanded ? "" : "bg-navy hover:bg-slate"}`}
                >
                  <span
                    aria-hidden
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-s font-bold ${
                      done[i] ? "bg-lime text-night" : i === current ? "bg-fg text-night" : "bg-slate text-muted"
                    }`}
                  >
                    {done[i] ? <Check size={15} strokeWidth={3} /> : i + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={`block font-bold ${!done[i] && i !== current ? "text-muted" : ""}`}>{title}</span>
                    {i === current && !expanded && <span className="block text-s text-muted">You&apos;re here</span>}
                  </span>
                  <span className="sr-only">{done[i] ? "(done)" : i === current ? "(next up)" : ""}</span>
                  <ChevronDown size={18} aria-hidden className={`shrink-0 text-muted ${expanded ? "rotate-180" : ""}`} />
                </button>
              </h2>
              {expanded && <div className="px-4 pb-5 pl-[3.75rem] max-sm:pl-4">{bodies[i]}</div>}
            </li>
          );
        })}
      </ol>

      <aside className="grid content-start gap-4 lg:sticky lg:top-10">
        <div className="rounded-md bg-navy px-5 py-5">
          <p className="eyebrow">Your progress</p>
          <p className="display mt-1 text-l">
            {completed} of {STEP_TITLES.length} done
          </p>
          <div aria-hidden className="mt-3 flex gap-1">
            {done.map((d, i) => (
              <span key={i} className={`block h-1.5 flex-1 rounded-full ${d ? "bg-lime" : "bg-slate"}`} />
            ))}
          </div>
          <p className="mt-3 text-s text-muted">Steps tick themselves off as Sentra sees them happen on the network.</p>
        </div>
        <BehindTheScenes />
      </aside>
    </div>
  );
}

function GasStep({ base, uni }: { base?: bigint; uni?: bigint }) {
  return (
    <div>
      <p className="text-s text-muted">
        Every action costs a tiny fee, paid in free test ETH. You need a little on two networks; about 0.01 ETH on each is plenty.
      </p>
      <ul className="mt-3 grid gap-1 text-s">
        {[
          { href: "https://console.optimism.io/faucet", label: "Superchain faucet", note: "Base Sepolia and Unichain Sepolia in one place" },
          { href: "https://portal.cdp.coinbase.com/products/faucet", label: "Coinbase faucet", note: "Base Sepolia" },
          { href: "https://docs.unichain.org/docs/tools/faucets", label: "Unichain's faucet list", note: "Unichain Sepolia" },
        ].map((f) => (
          <li key={f.href}>
            <a href={f.href} target="_blank" rel="noreferrer" className="font-bold">
              {f.label}
            </a>
            <span className="text-muted"> · {f.note}</span>
          </li>
        ))}
      </ul>
      <dl className="mt-4 grid gap-1.5 sm:grid-cols-2">
        {[
          { chain: vaultChain.id, value: base, use: "For adding money and protection" },
          { chain: originChain.id, value: uni, use: "For causing test problems" },
        ].map((x) => (
          <div key={x.chain} className="rounded-sm bg-night px-4 py-3">
            <dt className="text-s font-bold">{networks[x.chain].name}</dt>
            <dd className="tabular mt-0.5 font-bold">{x.value === undefined ? "Checking…" : `${formatAmount(x.value, 18, 4)} ETH`}</dd>
            <dd className="text-s text-muted">{x.use}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function FaucetStep({ balances }: { balances: ReturnType<typeof useBalances> }) {
  if (balances.isLoading) return <Loading rows={2} />;
  if (balances.error) return <LoadError error={balances.error} />;
  return (
    <div>
      <p className="text-s text-muted">They have no real value. You can claim each one once an hour.</p>
      <div className="mt-4 grid gap-1.5 sm:grid-cols-2">
        {balances.data!.map((b) => (
          <Faucet key={b.token.symbol} balance={b} />
        ))}
      </div>
    </div>
  );
}

function Faucet({ balance }: { balance: TokenBalance }) {
  const tx = useTx();
  const waiting = balance.nextClaimAt > Date.now() / 1000;
  return (
    <div className="rounded-sm bg-night px-4 py-4">
      <p className="font-bold">{balance.token.symbol}</p>
      <p className="text-s text-muted">
        {formatAmount(balance.wallet, balance.token.decimals, balance.token.precision)} in your wallet
      </p>
      <div className="mt-3">
        <Button
          size="s"
          disabled={waiting || tx.busy}
          onClick={() => tx.run({ chainId: vaultChain.id, address: balance.token.address, abi: sentraTestTokenAbi, functionName: "claim" })}
        >
          {tx.busy ? "Waiting for your wallet…" : `Get ${balance.token.symbol}`}
        </Button>
      </div>
      {waiting && <p className="mt-2 text-s text-muted">You can claim again at {formatTime(balance.nextClaimAt)}.</p>}
      <TxStatus phase={tx.phase} hash={tx.hash} error={tx.error} chainId={vaultChain.id} successText={`${balance.token.symbol} is in your wallet.`} />
    </div>
  );
}

function DepositStep({ balances }: { balances?: TokenBalance[] }) {
  const [index, setIndex] = useState(0);
  if (!balances) return <Loading rows={1} />;
  const b = balances[index] ?? balances[0];
  return (
    <div className="grid gap-4">
      {balances.length > 1 && (
        <Segmented label="Token" value={index} onChange={setIndex} options={balances.map((x, i) => ({ value: i, label: x.token.symbol }))} />
      )}
      <MoneyForm key={b.token.symbol} action="deposit" balance={b} />
    </div>
  );
}

function ProtectStep({ hasRule, pending }: { hasRule: boolean; pending: boolean }) {
  return (
    <div>
      <p className="text-s text-muted">
        Tell Sentra to watch one of the demo protocols, such as Harbor Lend. Pick everything it can watch for, so any test problem you cause counts.
      </p>
      {pending && !hasRule && <p className="mt-3 text-s font-bold">Your protection is saved. Sentra is getting ready to watch, which takes a minute or two.</p>}
      <div className="mt-4">
        <ButtonLink href="/app/protect" size="s" variant={hasRule ? "secondary" : "primary"}>
          {hasRule ? "Add another" : "Set up protection"}
        </ButtonLink>
      </div>
    </div>
  );
}

function WatchStep({ incidents }: { incidents: ReturnType<typeof useIncidents> }) {
  const protocols = useProtocols();
  const latest = (incidents.data ?? []).slice(0, 3);
  if (incidents.isLoading) return <Loading rows={2} />;
  if (latest.length === 0) {
    return <p className="text-s text-muted">Once you cause a problem for a protocol you&apos;re protecting, Sentra&apos;s response appears here as it happens.</p>;
  }
  return (
    <div>
      <p className="mb-3 text-s text-muted">This updates on its own. Open one to follow each step across the three networks.</p>
      <Timeline entries={buildTimeline({ incidents: latest, rules: [], txs: [], protocols: protocols.data })} grouped={false} />
    </div>
  );
}

function Simulate({ watched }: { watched: Hex[] }) {
  const { address } = useConnection();
  const protocols = useProtocols();
  const [protocolId, setProtocolId] = useState<Hex>();
  const [kind, setKind] = useState(0);
  const tx = useTx();
  const restore = useTx();

  const access = useQuery({
    queryKey: ["can-raise", address, protocolId],
    enabled: Boolean(address && protocolId),
    refetchInterval: 10_000,
    queryFn: () => originClient().readContract({ address: env.protocol!, abi: mockRiskProtocolAbi, functionName: "canRaise", args: [address!, protocolId!] }),
  });

  const selected = protocols.data?.find((p) => p.id === protocolId);
  const [allowed, availableAt] = access.data ?? [false, 0n];
  const isWatched = (id: Hex) => watched.some((w) => w.toLowerCase() === id.toLowerCase());

  if (protocols.isLoading) return <Loading rows={2} />;
  if (protocols.error) return <LoadError error={protocols.error} />;

  return (
    <div>
      <p className="text-s text-muted">Make a demo protocol run into trouble. If your protection is watching it, Sentra steps in on its own.</p>
      <div className="mt-4 grid gap-6 md:grid-cols-2">
        <fieldset className="grid content-start gap-1.5">
          <legend className="mb-2 text-s font-bold">Which protocol?</legend>
          {protocols.data!.map((p) => (
            <Choice
              onCard
              key={p.id}
              name="sim-protocol"
              value={p.id}
              checked={protocolId === p.id}
              onChange={() => setProtocolId(p.id)}
              title={p.name}
              description={
                p.status === 2
                  ? `In trouble right now: ${kindLabel(p.lastKind).toLowerCase()}`
                  : isWatched(p.id)
                    ? "Running normally. Your protection is watching it."
                    : "Running normally. Not protected."
              }
            />
          ))}
        </fieldset>
        <fieldset className="grid content-start gap-1.5">
          <legend className="mb-2 text-s font-bold">What goes wrong?</legend>
          {SIGNAL_KINDS.map((k) => (
            <Choice onCard key={k.id} name="sim-kind" value={String(k.id)} checked={kind === k.id} onChange={() => setKind(k.id)} title={k.short} />
          ))}
        </fieldset>
      </div>
      {protocolId && !isWatched(protocolId) && (
        <p className="mt-4 text-s">
          You aren&apos;t protecting {selected?.name} yet, so Sentra won&apos;t move anything. You can still cause a problem to see what happens.
        </p>
      )}
      <div className="mt-5 flex flex-wrap gap-2">
        <Button
          disabled={!protocolId || !allowed || tx.busy}
          onClick={() =>
            tx.run({
              chainId: originChain.id,
              address: env.protocol!,
              abi: mockRiskProtocolAbi,
              functionName: "raiseSignal",
              args: [protocolId!, kind, "Raised from Sentra test tools"],
            })
          }
        >
          {tx.busy ? "Waiting for your wallet…" : `Cause the problem${selected ? ` for ${selected.name}` : ""}`}
        </Button>
        {selected?.status === 2 && (
          <Button
            variant="secondary"
            disabled={restore.busy}
            onClick={() => restore.run({ chainId: originChain.id, address: env.protocol!, abi: mockRiskProtocolAbi, functionName: "restore", args: [protocolId!] })}
          >
            Fix it again
          </Button>
        )}
      </div>
      {protocolId && access.data && !allowed && (
        <p className="mt-3 text-s text-muted">
          {availableAt > 0n
            ? `To keep things fair for everyone testing, each protocol can only have a problem every few minutes. Try again at ${formatTime(availableAt)}.`
            : "Test problems are switched off for this copy of Sentra."}
        </p>
      )}
      <TxStatus phase={tx.phase} hash={tx.hash} error={tx.error} chainId={originChain.id} successText="Done. Sentra should spot it in a few seconds. Open the next step to follow along." />
      <TxStatus phase={restore.phase} hash={restore.hash} error={restore.error} chainId={originChain.id} successText="The protocol is running normally again." />
    </div>
  );
}

function BehindTheScenes() {
  const monitorFunds = useQuery({
    queryKey: ["monitor-funds"],
    refetchInterval: 30_000,
    queryFn: async () => {
      try {
        return await reactiveClient().getBalance({ address: env.monitor! });
      } catch {
        return null;
      }
    },
  });
  const rows = [
    { label: "Demo protocols", chain: originChain.id, address: env.protocol },
    { label: "Sentra's watcher", chain: reactiveChain.id, address: env.monitor },
    { label: "Your vault", chain: vaultChain.id, address: env.vault },
  ];
  return (
    <details className="rounded-md bg-navy px-5 py-4 text-s">
      <summary className="cursor-pointer font-bold">Behind the scenes</summary>
      <dl className="mt-3 grid gap-3">
        {rows.map((r) => (
          <div key={r.label}>
            <dt className="text-muted">{r.label}</dt>
            <dd>
              <a href={addressUrl(r.chain, r.address ?? "")} target="_blank" rel="noreferrer" className="tabular">
                {shortAddress(r.address)}
              </a>{" "}
              on {networks[r.chain].name}
            </dd>
          </div>
        ))}
        <div>
          <dt className="text-muted">Watcher fee balance</dt>
          <dd>
            {monitorFunds.data === undefined ? "Checking…" : monitorFunds.data === null ? "Can't check right now" : `${formatAmount(monitorFunds.data, 18, 3)} lREACT`}
          </dd>
        </div>
      </dl>
    </details>
  );
}
