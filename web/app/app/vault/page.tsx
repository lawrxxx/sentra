"use client";

import Link from "next/link";
import { useState } from "react";
import { erc20Abi, parseUnits } from "viem";
import { useConnection } from "wagmi";
import { sentraVaultAbi } from "@/abi/SentraVault";
import { LoadError, Loading, PageTitle, RequireWallet } from "@/components/app/States";
import { Button, ButtonLink } from "@/components/ui/Button";
import { ExternalTx } from "@/components/ui/ExternalTx";
import { Field } from "@/components/ui/Field";
import { TxStatus } from "@/components/ui/TxStatus";
import { addressUrl, vaultChain } from "@/config/chains";
import { env } from "@/config/env";
import { tokenByAddress } from "@/config/contracts";
import { useVaultHistory, type VaultTx } from "@/hooks/useHistory";
import { useBalances, type TokenBalance } from "@/hooks/useSentra";
import { useTx } from "@/hooks/useTx";
import { formatAmount, formatDate } from "@/lib/format";

export default function VaultPage() {
  return (
    <>
      <PageTitle title="Your vault">
        Your Sentra vault on Base Sepolia. <strong className="text-ink">Active</strong> funds are exposed to the
        protocols you watch and covered by your rules. <strong className="text-ink">Safe</strong> funds have been set
        aside. Both are yours and can be withdrawn at any time.
      </PageTitle>
      <RequireWallet purpose="Your vault balances belong to your wallet address.">
        <Vault />
      </RequireWallet>
    </>
  );
}

function Vault() {
  const { address } = useConnection();
  const balances = useBalances(address);
  const [selected, setSelected] = useState(0);

  if (balances.isLoading) return <Loading what="Reading your balances on Base Sepolia" />;
  if (balances.error || !balances.data) return <LoadError error={balances.error} />;
  const b = balances.data[selected];

  return (
    <div className="grid gap-16">
      <div role="tablist" aria-label="Asset" className="flex gap-6">
        {balances.data.map((x, i) => (
          <button
            key={x.token.symbol}
            role="tab"
            aria-selected={i === selected}
            onClick={() => setSelected(i)}
            className={`py-1 text-l font-bold ${i === selected ? "underline decoration-2 decoration-guard underline-offset-8" : "text-ash hover:text-ink"}`}
          >
            {x.token.symbol}
          </button>
        ))}
      </div>
      <TokenPanel key={b.token.symbol} balance={b} />
      <History />
    </div>
  );
}

type Action = "deposit" | "withdraw" | "shield" | "unshield";

function TokenPanel({ balance }: { balance: TokenBalance }) {
  const { token } = balance;
  const [action, setAction] = useState<Action>("deposit");
  const fmt = (v: bigint) => formatAmount(v, token.decimals, token.precision);

  return (
    <section className="grid gap-12 md:grid-cols-[minmax(0,5fr)_minmax(0,5fr)] md:gap-16">
      <div>
        <p className="text-s text-ash">
          {token.name} · test token with no value ·{" "}
          <a href={addressUrl(vaultChain.id, token.address)} target="_blank" rel="noreferrer">
            contract
          </a>
        </p>
        <dl className="mt-6 grid gap-6">
          <div>
            <dt className="font-bold">Active</dt>
            <dd className="text-xl font-bold">{fmt(balance.active)} <span className="text-l">{token.symbol}</span></dd>
          </div>
          <div className="grid grid-cols-2 gap-6">
            <div>
              <dt className="font-bold">Safe</dt>
              <dd className="text-l font-bold">{fmt(balance.safe)} {token.symbol}</dd>
            </div>
            <div>
              <dt className="font-bold">In your wallet</dt>
              <dd className="text-l font-bold">{fmt(balance.wallet)} {token.symbol}</dd>
            </div>
          </div>
        </dl>
        {balance.wallet === 0n && balance.active === 0n && balance.safe === 0n && (
          <p className="mt-6 text-s">
            You have no {token.symbol} yet.{" "}
            <Link href="/app/testnet" className="font-bold">
              Claim free test tokens
            </Link>
            .
          </p>
        )}
      </div>

      <div className="bg-mist p-6 md:p-8">
        <div role="tablist" aria-label="Action" className="flex flex-wrap gap-x-5 gap-y-2 text-s font-bold">
          {(
            [
              ["deposit", "Deposit"],
              ["withdraw", "Withdraw"],
              ["shield", "Move to safe"],
              ["unshield", "Move to active"],
            ] as [Action, string][]
          ).map(([a, label]) => (
            <button
              key={a}
              role="tab"
              aria-selected={a === action}
              onClick={() => setAction(a)}
              className={a === action ? "underline decoration-2 decoration-guard underline-offset-6" : "text-ash hover:text-ink"}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="mt-6">
          <ActionForm key={action} action={action} balance={balance} />
        </div>
      </div>
    </section>
  );
}

function ActionForm({ action, balance }: { action: Action; balance: TokenBalance }) {
  const { token } = balance;
  const [value, setValue] = useState("");
  const [fromSafe, setFromSafe] = useState(false);
  const approveTx = useTx();
  const tx = useTx();

  const source =
    action === "deposit" ? balance.wallet : action === "withdraw" ? (fromSafe ? balance.safe : balance.active) : action === "shield" ? balance.active : balance.safe;
  let amount: bigint | undefined;
  let parseError: string | undefined;
  try {
    amount = value ? parseUnits(value, token.decimals) : undefined;
  } catch {
    parseError = "Enter a number, like 25 or 0.5.";
  }
  if (amount !== undefined && amount > source) parseError = "That is more than you have available.";
  if (amount === 0n) parseError = "Enter an amount above zero.";
  const needsApproval = action === "deposit" && amount !== undefined && balance.allowance < amount;
  const ready = amount !== undefined && !parseError;

  const copy = {
    deposit: { label: "Deposit", help: `Moves ${token.symbol} from your wallet into your active balance.`, done: "Deposited into your active balance." },
    withdraw: { label: "Withdraw", help: "Sends funds from your vault back to your wallet.", done: "Withdrawn to your wallet." },
    shield: { label: "Move to safe", help: "Sets funds aside so protection rules no longer need to move them.", done: "Moved to your safe balance." },
    unshield: { label: "Move to active", help: "Returns safe funds to your active balance, where your rules cover them.", done: "Moved to your active balance." },
  }[action];

  const submit = async () => {
    if (!amount) return;
    if (action === "deposit") {
      await tx.run({ chainId: vaultChain.id, address: env.vault!, abi: sentraVaultAbi, functionName: "deposit", args: [token.address, amount] });
    } else if (action === "withdraw") {
      await tx.run({ chainId: vaultChain.id, address: env.vault!, abi: sentraVaultAbi, functionName: "withdraw", args: [token.address, amount, fromSafe] });
    } else {
      await tx.run({ chainId: vaultChain.id, address: env.vault!, abi: sentraVaultAbi, functionName: action, args: [token.address, amount] });
    }
    setValue("");
  };

  return (
    <div>
      <p className="text-s">{copy.help}</p>
      {action === "withdraw" && (
        <div className="mt-4 flex gap-5 text-s font-bold" role="radiogroup" aria-label="Withdraw from">
          {[false, true].map((s) => (
            <label key={String(s)} className="flex cursor-pointer items-center gap-2">
              <input type="radio" name="from" checked={fromSafe === s} onChange={() => setFromSafe(s)} className="accent-[#2f5b44]" />
              From {s ? "safe" : "active"}
            </label>
          ))}
        </div>
      )}
      <div className="mt-4">
        <Field
          label="Amount"
          inputMode="decimal"
          placeholder="0.00"
          value={value}
          onChange={(e) => setValue(e.target.value.trim())}
          suffix={token.symbol}
          error={value ? parseError : undefined}
          hint={
            <button type="button" className="underline" onClick={() => setValue(formatAmount(source, token.decimals, token.decimals).replace(/,/g, ""))}>
              Available: {formatAmount(source, token.decimals, token.precision)} {token.symbol}
            </button>
          }
        />
      </div>
      <div className="mt-5 flex flex-wrap gap-3">
        {needsApproval ? (
          <Button
            variant="ink"
            disabled={!ready || approveTx.busy}
            onClick={() =>
              approveTx.run({ chainId: vaultChain.id, address: token.address, abi: erc20Abi, functionName: "approve", args: [env.vault!, amount!] })
            }
          >
            {approveTx.busy ? "Waiting…" : `Allow Sentra to use your ${token.symbol}`}
          </Button>
        ) : (
          <Button variant={action === "shield" ? "guard" : "ink"} disabled={!ready || tx.busy} onClick={submit}>
            {tx.busy ? "Waiting…" : copy.label}
          </Button>
        )}
      </div>
      {needsApproval && (
        <p className="mt-3 text-s text-ash">
          Two steps. First, allow the vault to take exactly {value} {token.symbol} from your wallet. Then deposit it.
        </p>
      )}
      <TxStatus phase={approveTx.phase} hash={approveTx.hash} error={approveTx.error} chainId={vaultChain.id} successText="Allowed. Now deposit." />
      <TxStatus phase={tx.phase} hash={tx.hash} error={tx.error} chainId={vaultChain.id} successText={copy.done} />
    </div>
  );
}

const txLabel: Record<VaultTx["kind"], string> = {
  deposit: "Deposit",
  withdraw: "Withdrawal",
  shield: "Moved to safe",
  unshield: "Moved to active",
  protected: "Protection moved funds",
  recovered: "Recovered after failed action",
};

function History() {
  const { address } = useConnection();
  const history = useVaultHistory(address);
  return (
    <section>
      <h2 className="text-l font-bold">Vault transactions</h2>
      {history.isLoading ? (
        <Loading what="Reading vault events" />
      ) : history.error ? (
        <LoadError error={history.error} />
      ) : !history.data?.length ? (
        <p className="mt-4 text-ash">No vault transactions yet.</p>
      ) : (
        <ul className="mt-6 grid gap-1">
          {history.data.map((t) => {
            const token = tokenByAddress(t.token);
            return (
              <li key={`${t.hash}-${t.kind}-${t.ruleId ?? ""}`} className="grid grid-cols-2 gap-x-6 gap-y-1 py-3 text-s md:grid-cols-[2fr_2fr_2fr_2fr]">
                <span className={`font-bold ${t.kind === "protected" ? "text-guard" : ""}`}>
                  {txLabel[t.kind]}
                  {t.kind === "withdraw" && <span className="font-normal text-ash"> from {t.fromSafe ? "safe" : "active"}</span>}
                </span>
                <span className="tabular text-right md:text-left">
                  {token ? `${formatAmount(t.amount, token.decimals, token.precision)} ${token.symbol}` : t.amount.toString()}
                </span>
                <span className="text-ash">{formatDate(t.timestamp)}</span>
                <span className="text-right md:text-left">
                  {t.eventId ? (
                    <Link href={`/app/incidents/${t.eventId}?rule=${t.ruleId}`}>View incident</Link>
                  ) : (
                    <ExternalTx chainId={vaultChain.id} hash={t.hash} />
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-6 text-s text-ash">
        Read directly from vault events on Base Sepolia. <ButtonLink href={addressUrl(vaultChain.id, env.vault ?? "")} variant="quiet" className="min-h-0! text-s!">Vault contract</ButtonLink>
      </p>
    </section>
  );
}
