"use client";

import { useQuery } from "@tanstack/react-query";
import { useState, type ReactNode } from "react";
import type { Hex } from "viem";
import { useConnection } from "wagmi";
import { mockRiskProtocolAbi } from "@/abi/MockRiskProtocol";
import { sentraTestTokenAbi } from "@/abi/SentraTestToken";
import { ruleState } from "@/components/app/RuleStatus";
import { LoadError, Loading, PageTitle, RequireWallet } from "@/components/app/States";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Choice } from "@/components/ui/Choice";
import { TxStatus } from "@/components/ui/TxStatus";
import { addressUrl, networks, originChain, reactiveChain, vaultChain } from "@/config/chains";
import { env } from "@/config/env";
import { useBalances, useProtocols, useRules, type TokenBalance } from "@/hooks/useSentra";
import { useTx } from "@/hooks/useTx";
import { originClient, reactiveClient, vaultClient } from "@/lib/clients";
import { formatAmount, formatTime, shortAddress } from "@/lib/format";
import { SIGNAL_KINDS, kindLabel } from "@/lib/language";

export default function TestnetPage() {
  return (
    <>
      <PageTitle title="Try Sentra">
        See protection work from start to finish, with free test tokens and a pretend protocol you can cause trouble for.
      </PageTitle>
      <RequireWallet purpose="Connect your wallet to get free test tokens and try Sentra out.">
        <Tools />
      </RequireWallet>
    </>
  );
}

function Step({ n, title, done, children }: { n: number; title: string; done?: boolean; children: ReactNode }) {
  return (
    <section className="grid grid-cols-[auto_1fr] gap-4 md:gap-6">
      <span aria-hidden className={`flex h-10 w-10 items-center justify-center rounded-full font-bold ${done ? "bg-forest text-ivory" : "bg-fern"}`}>
        {n}
      </span>
      <div className="min-w-0">
        <h2 className="text-l font-bold">
          {title}
          {done && <span className="sr-only"> (done)</span>}
        </h2>
        <div className="mt-3">{children}</div>
      </div>
    </section>
  );
}

function Tools() {
  const { address } = useConnection();
  const balances = useBalances(address);
  const rules = useRules(address);
  const gas = useQuery({
    queryKey: ["gas", address],
    enabled: Boolean(address),
    refetchInterval: 15_000,
    queryFn: async () => {
      const [base, uni] = await Promise.all([vaultClient().getBalance({ address: address! }), originClient().getBalance({ address: address! })]);
      return { base, uni };
    },
  });
  const hasGas = gas.data ? gas.data.base > 0n && gas.data.uni > 0n : undefined;
  const hasTokens = balances.data?.some((b) => b.wallet > 0n || b.active > 0n || b.safe > 0n);
  const hasDeposit = balances.data?.some((b) => b.active > 0n);
  const hasRule = rules.data?.some((r) => ruleState(r) === "active");

  return (
    <div className="grid gap-14">
      <Step n={1} title="Get test ETH for network fees" done={hasGas}>
        <p className="max-w-2xl">
          Every action costs a tiny fee, paid in free test ETH. You need some on two networks. Search for a &quot;Base
          Sepolia faucet&quot; and a &quot;Unichain Sepolia faucet&quot; to get it.
        </p>
        <dl className="mt-5 grid gap-3 sm:grid-cols-2">
          {[
            { chain: vaultChain.id, value: gas.data?.base, use: "For adding money and setting up protection" },
            { chain: originChain.id, value: gas.data?.uni, use: "For causing test problems" },
          ].map((x) => (
            <div key={x.chain} className="rounded-md bg-mint px-5 py-4">
              <dt className="font-bold">{networks[x.chain].name}</dt>
              <dd className="text-l font-bold tabular">{x.value === undefined ? "…" : formatAmount(x.value, 18, 4)} ETH</dd>
              <dd className="text-s">{x.use}</dd>
            </div>
          ))}
        </dl>
      </Step>

      <Step n={2} title="Grab free test tokens" done={hasTokens}>
        <p className="max-w-2xl">They have no real value. You can claim each one once an hour.</p>
        {balances.isLoading ? (
          <div className="mt-5">
            <Loading rows={2} />
          </div>
        ) : balances.error ? (
          <div className="mt-5">
            <LoadError error={balances.error} />
          </div>
        ) : (
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {balances.data!.map((b) => (
              <Faucet key={b.token.symbol} balance={b} />
            ))}
          </div>
        )}
      </Step>

      <Step n={3} title="Add them and set up protection" done={hasDeposit && hasRule}>
        <p className="max-w-2xl">Put some tokens in Sentra, then tell it what to watch for. Pick one of the test protocols below.</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <ButtonLink href="/app/vault" variant={hasDeposit ? "secondary" : "primary"}>
            Add money
          </ButtonLink>
          <ButtonLink href="/app/protect" variant={hasDeposit && !hasRule ? "primary" : "secondary"}>
            Set up protection
          </ButtonLink>
        </div>
      </Step>

      <Step n={4} title="Cause a test problem">
        <Simulate />
      </Step>
    </div>
  );
}

function Faucet({ balance }: { balance: TokenBalance }) {
  const tx = useTx();
  const now = Date.now() / 1000;
  const waiting = balance.nextClaimAt > now;
  return (
    <div className="rounded-lg bg-mint p-5">
      <p className="font-bold">{balance.token.symbol}</p>
      <p className="text-s">
        You have {formatAmount(balance.wallet, balance.token.decimals, balance.token.precision)} in your wallet
      </p>
      <div className="mt-4">
        <Button
          disabled={waiting || tx.busy}
          onClick={() => tx.run({ chainId: vaultChain.id, address: balance.token.address, abi: sentraTestTokenAbi, functionName: "claim" })}
        >
          {tx.busy ? "Waiting for your wallet…" : `Get ${balance.token.symbol}`}
        </Button>
      </div>
      {waiting && <p className="mt-3 text-s">You can claim again at {formatTime(balance.nextClaimAt)}.</p>}
      <TxStatus phase={tx.phase} hash={tx.hash} error={tx.error} chainId={vaultChain.id} successText={`${balance.token.symbol} is in your wallet.`} />
    </div>
  );
}

function Simulate() {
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
    queryFn: () =>
      originClient().readContract({ address: env.protocol!, abi: mockRiskProtocolAbi, functionName: "canRaise", args: [address!, protocolId!] }),
  });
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

  const selected = protocols.data?.find((p) => p.id === protocolId);
  const [allowed, availableAt] = access.data ?? [false, 0n];

  return (
    <div>
      <p className="max-w-2xl">
        Make one of the pretend protocols run into trouble. If your protection is watching it, Sentra steps in on its
        own. Follow along on your{" "}
        <a href="/app/activity" className="font-bold text-forest">
          activity
        </a>{" "}
        page.
      </p>
      {protocols.isLoading ? (
        <div className="mt-5">
          <Loading rows={2} />
        </div>
      ) : protocols.error ? (
        <div className="mt-5">
          <LoadError error={protocols.error} />
        </div>
      ) : (
        <div className="mt-6 grid gap-8 md:grid-cols-2 md:gap-10">
          <fieldset className="grid content-start gap-2">
            <legend className="mb-3 font-bold">Which protocol?</legend>
            {protocols.data!.map((p) => (
              <Choice
                key={p.id}
                name="sim-protocol"
                value={p.id}
                checked={protocolId === p.id}
                onChange={() => setProtocolId(p.id)}
                title={p.name}
                description={p.status === 2 ? `In trouble right now: ${kindLabel(p.lastKind).toLowerCase()}` : "Running normally"}
              />
            ))}
          </fieldset>
          <div>
            <fieldset className="grid gap-2">
              <legend className="mb-3 font-bold">What goes wrong?</legend>
              {SIGNAL_KINDS.map((k) => (
                <Choice key={k.id} name="sim-kind" value={String(k.id)} checked={kind === k.id} onChange={() => setKind(k.id)} title={k.short} />
              ))}
            </fieldset>
            <div className="mt-6 flex flex-wrap gap-3">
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
                {tx.busy ? "Waiting for your wallet…" : "Cause the problem"}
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
              <p className="mt-4">
                {availableAt > 0n
                  ? `To keep things fair for everyone testing, each protocol can only have a problem every few minutes. Try again at ${formatTime(availableAt)}.`
                  : "Test problems are switched off for this copy of Sentra."}
              </p>
            )}
            <TxStatus phase={tx.phase} hash={tx.hash} error={tx.error} chainId={originChain.id} successText="Done. Sentra should spot it in a few seconds." />
            <TxStatus phase={restore.phase} hash={restore.hash} error={restore.error} chainId={originChain.id} successText="The protocol is running normally again." />
          </div>
        </div>
      )}
      <details className="mt-10 rounded-lg bg-mint p-5 text-s">
        <summary className="cursor-pointer font-bold">Behind the scenes</summary>
        <dl className="mt-4 grid gap-4 sm:grid-cols-3">
          <div>
            <dt className="font-bold">Test protocols</dt>
            <dd>
              <a href={addressUrl(originChain.id, env.protocol ?? "")} target="_blank" rel="noreferrer">
                {shortAddress(env.protocol)}
              </a>{" "}
              on {networks[originChain.id].name}
            </dd>
          </div>
          <div>
            <dt className="font-bold">Sentra&apos;s watcher</dt>
            <dd>
              <a href={addressUrl(reactiveChain.id, env.monitor ?? "")} target="_blank" rel="noreferrer">
                {shortAddress(env.monitor)}
              </a>{" "}
              on {networks[reactiveChain.id].name}
            </dd>
            <dd className="text-stone">
              Fee balance: {monitorFunds.data === undefined ? "…" : monitorFunds.data === null ? "can't check right now" : `${formatAmount(monitorFunds.data, 18, 3)} lREACT`}
            </dd>
          </div>
          <div>
            <dt className="font-bold">Your vault</dt>
            <dd>
              <a href={addressUrl(vaultChain.id, env.vault ?? "")} target="_blank" rel="noreferrer">
                {shortAddress(env.vault)}
              </a>{" "}
              on {networks[vaultChain.id].name}
            </dd>
          </div>
        </dl>
      </details>
    </div>
  );
}
