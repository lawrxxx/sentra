"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import type { Hex } from "viem";
import { useConnection } from "wagmi";
import { mockRiskProtocolAbi } from "@/abi/MockRiskProtocol";
import { sentraTestTokenAbi } from "@/abi/SentraTestToken";
import { LoadError, Loading, PageTitle, RequireWallet } from "@/components/app/States";
import { Button } from "@/components/ui/Button";
import { Choice } from "@/components/ui/Choice";
import { TxStatus } from "@/components/ui/TxStatus";
import { addressUrl, networks, originChain, reactiveChain, vaultChain } from "@/config/chains";
import { env } from "@/config/env";
import { useBalances, useProtocols, type TokenBalance } from "@/hooks/useSentra";
import { useTx } from "@/hooks/useTx";
import { originClient, reactiveClient, vaultClient } from "@/lib/clients";
import { formatAmount, formatDate, shortAddress } from "@/lib/format";
import { SIGNAL_KINDS, kindLabel } from "@/lib/language";

export default function TestnetPage() {
  return (
    <>
      <PageTitle title="Test tools">
        Everything you need to try Sentra on testnet: free test tokens, and a way to make a test protocol raise a risk
        signal so you can watch protection run from start to finish. None of this exists on a real deployment.
      </PageTitle>
      <RequireWallet purpose="Test tokens are sent to your wallet, and test signals are sent from it.">
        <Tools />
      </RequireWallet>
    </>
  );
}

function Tools() {
  const { address } = useConnection();
  const balances = useBalances(address);
  return (
    <div className="grid gap-16">
      <Gas />
      <section>
        <h2 className="text-l font-bold">1. Get test tokens</h2>
        <p className="mt-2 max-w-2xl text-ash">Each token can be claimed once an hour. They are sent to your wallet on Base Sepolia.</p>
        {balances.isLoading ? (
          <Loading />
        ) : balances.error ? (
          <LoadError error={balances.error} />
        ) : (
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {balances.data!.map((b) => (
              <Faucet key={b.token.symbol} balance={b} />
            ))}
          </div>
        )}
      </section>
      <Simulate />
    </div>
  );
}

function Gas() {
  const { address } = useConnection();
  const gas = useQuery({
    queryKey: ["gas", address],
    enabled: Boolean(address),
    refetchInterval: 15_000,
    queryFn: async () => {
      const [base, uni] = await Promise.all([vaultClient().getBalance({ address: address! }), originClient().getBalance({ address: address! })]);
      return { base, uni };
    },
  });
  return (
    <section>
      <h2 className="text-l font-bold">Network fees</h2>
      <p className="mt-2 max-w-2xl text-ash">
        You pay small fees in test ETH. Get it from a public faucet for each network if your balance is empty.
      </p>
      <dl className="mt-6 grid gap-6 sm:grid-cols-2">
        {[
          { chain: vaultChain.id, value: gas.data?.base, use: "Deposits, rules and withdrawals" },
          { chain: originChain.id, value: gas.data?.uni, use: "Raising test signals" },
        ].map((x) => (
          <div key={x.chain}>
            <dt className="font-bold">{networks[x.chain].name}</dt>
            <dd className="text-l font-bold">{x.value === undefined ? "—" : formatAmount(x.value, 18, 4)} ETH</dd>
            <dd className="text-s text-ash">{x.use}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-s text-ash">
        Reactive Lasna fees are paid by Sentra&apos;s monitor contract, not by you.
      </p>
    </section>
  );
}

function Faucet({ balance }: { balance: TokenBalance }) {
  const tx = useTx();
  const now = Date.now() / 1000;
  const waiting = balance.nextClaimAt > now;
  return (
    <div className="bg-mist p-6">
      <p className="font-bold">{balance.token.name}</p>
      <p className="text-s text-ash">
        In wallet: {formatAmount(balance.wallet, balance.token.decimals, balance.token.precision)} {balance.token.symbol}
      </p>
      <div className="mt-4">
        <Button
          variant="ink"
          disabled={waiting || tx.busy}
          onClick={() => tx.run({ chainId: vaultChain.id, address: balance.token.address, abi: sentraTestTokenAbi, functionName: "claim" })}
        >
          {tx.busy ? "Waiting…" : `Claim ${balance.token.symbol}`}
        </Button>
      </div>
      {waiting && <p className="mt-2 text-s">Available again {formatDate(balance.nextClaimAt)}.</p>}
      <TxStatus phase={tx.phase} hash={tx.hash} error={tx.error} chainId={vaultChain.id} successText={`${balance.token.symbol} sent to your wallet.`} />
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
        return undefined;
      }
    },
  });

  const selected = protocols.data?.find((p) => p.id === protocolId);
  const [allowed, availableAt] = access.data ?? [false, 0n];

  return (
    <section>
      <h2 className="text-l font-bold">2. Simulate a risk event</h2>
      <p className="mt-2 max-w-2xl text-ash">
        Make a test protocol on Unichain Sepolia raise a risk signal. If you have a rule watching it, Sentra will react
        on its own. Follow it on your <a href="/app/activity">activity</a> page.
      </p>
      {protocols.isLoading ? (
        <Loading />
      ) : protocols.error ? (
        <LoadError error={protocols.error} />
      ) : (
        <div className="mt-6 grid gap-10 md:grid-cols-2 md:gap-16">
          <fieldset className="grid gap-2">
            <legend className="mb-3 font-bold">Protocol</legend>
            {protocols.data!.map((p) => (
              <Choice
                key={p.id}
                name="sim-protocol"
                value={p.id}
                checked={protocolId === p.id}
                onChange={() => setProtocolId(p.id)}
                title={p.name}
                description={p.status === 2 ? `At risk since ${formatDate(p.lastSignalAt)}: ${kindLabel(p.lastKind).toLowerCase()}` : "Operating normally"}
              />
            ))}
          </fieldset>
          <div>
            <fieldset className="grid gap-2">
              <legend className="mb-3 font-bold">Signal</legend>
              {SIGNAL_KINDS.map((k) => (
                <Choice key={k.id} name="sim-kind" value={String(k.id)} checked={kind === k.id} onChange={() => setKind(k.id)} title={k.short} />
              ))}
            </fieldset>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button
                variant="ink"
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
                {tx.busy ? "Waiting…" : "Raise risk signal"}
              </Button>
              {selected?.status === 2 && (
                <Button
                  variant="paper"
                  className="bg-mist! hover:bg-sage!"
                  disabled={restore.busy}
                  onClick={() => restore.run({ chainId: originChain.id, address: env.protocol!, abi: mockRiskProtocolAbi, functionName: "restore", args: [protocolId!] })}
                >
                  Mark as recovered
                </Button>
              )}
            </div>
            {protocolId && access.data && !allowed && (
              <p className="mt-3 text-s">
                {availableAt > 0n
                  ? `To keep the test network usable, each protocol can raise a public test signal every few minutes. Try again after ${formatDate(availableAt)}.`
                  : "Public test signals are turned off for this deployment."}
              </p>
            )}
            <p className="mt-3 text-s text-ash">This sends a transaction on Unichain Sepolia and costs a small amount of test ETH.</p>
            <TxStatus phase={tx.phase} hash={tx.hash} error={tx.error} chainId={originChain.id} successText="Risk signal raised. Sentra's monitor should pick it up shortly." />
            <TxStatus phase={restore.phase} hash={restore.hash} error={restore.error} chainId={originChain.id} successText="Protocol marked as recovered." />
          </div>
        </div>
      )}
      <dl className="mt-12 grid gap-4 text-s sm:grid-cols-3">
        <div>
          <dt className="font-bold">Risk protocol</dt>
          <dd><a href={addressUrl(originChain.id, env.protocol ?? "")} target="_blank" rel="noreferrer">{shortAddress(env.protocol)}</a> on {networks[originChain.id].name}</dd>
        </div>
        <div>
          <dt className="font-bold">Sentra monitor</dt>
          <dd><a href={addressUrl(reactiveChain.id, env.monitor ?? "")} target="_blank" rel="noreferrer">{shortAddress(env.monitor)}</a> on {networks[reactiveChain.id].name}</dd>
          <dd className="text-ash">Balance for reactive fees: {monitorFunds.data === undefined ? "unavailable" : `${formatAmount(monitorFunds.data, 18, 3)} lREACT`}</dd>
        </div>
        <div>
          <dt className="font-bold">Sentra vault</dt>
          <dd><a href={addressUrl(vaultChain.id, env.vault ?? "")} target="_blank" rel="noreferrer">{shortAddress(env.vault)}</a> on {networks[vaultChain.id].name}</dd>
        </div>
      </dl>
    </section>
  );
}
