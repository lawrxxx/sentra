"use client";

import { ArrowDownLeft, ArrowUpRight, ShieldCheck, Undo2, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { erc20Abi, formatUnits, parseUnits } from "viem";
import { useConnection } from "wagmi";
import { sentraVaultAbi } from "@/abi/SentraVault";
import { LoadError, Loading, PageTitle, RequireWallet } from "@/components/app/States";
import { Button } from "@/components/ui/Button";
import { ExternalTx } from "@/components/ui/ExternalTx";
import { Field } from "@/components/ui/Field";
import { TxStatus } from "@/components/ui/TxStatus";
import { vaultChain } from "@/config/chains";
import { env } from "@/config/env";
import { tokenByAddress } from "@/config/contracts";
import { useVaultHistory, type VaultTx } from "@/hooks/useHistory";
import { useBalances, type TokenBalance } from "@/hooks/useSentra";
import { useTx } from "@/hooks/useTx";
import { formatAmount, formatDay, formatTime } from "@/lib/format";

export default function VaultPage() {
  return (
    <>
      <PageTitle title="Your money">
        Sentra keeps two balances for you. Both are yours, and you can take money out whenever you like.
      </PageTitle>
      <RequireWallet purpose="Connect your wallet to see and manage the money you keep in Sentra.">
        <Vault />
      </RequireWallet>
    </>
  );
}

function Vault() {
  const { address } = useConnection();
  const balances = useBalances(address);
  const [selected, setSelected] = useState(0);

  if (balances.isLoading) return <Loading what="Getting your balances" />;
  if (balances.error || !balances.data) return <LoadError error={balances.error} />;
  const b = balances.data[selected] ?? balances.data[0];
  if (!b) return null;

  return (
    <div className="grid gap-14 md:gap-20">
      <div className="grid gap-6">
        {balances.data.length > 1 && (
          <div role="tablist" aria-label="Token" className="flex gap-2">
            {balances.data.map((x, i) => (
              <button
                key={x.token.symbol}
                role="tab"
                aria-selected={i === selected}
                onClick={() => setSelected(i)}
                className={`rounded-md px-5 py-2.5 font-bold ${i === selected ? "bg-forest text-ivory" : "bg-mint hover:bg-fern"}`}
              >
                {x.token.symbol}
              </button>
            ))}
          </div>
        )}
        <TokenPanel key={b.token.symbol} balance={b} />
      </div>
      <History />
    </div>
  );
}

type Action = "deposit" | "withdraw" | "shield" | "unshield";

const ACTIONS: { id: Action; label: string; icon: LucideIcon }[] = [
  { id: "deposit", label: "Add money", icon: ArrowDownLeft },
  { id: "withdraw", label: "Take out", icon: ArrowUpRight },
  { id: "shield", label: "Move to safe", icon: ShieldCheck },
  { id: "unshield", label: "Move to main", icon: Undo2 },
];

function TokenPanel({ balance }: { balance: TokenBalance }) {
  const { token } = balance;
  const [action, setAction] = useState<Action>("deposit");
  const fmt = (v: bigint) => formatAmount(v, token.decimals, token.precision);
  const empty = balance.wallet === 0n && balance.active === 0n && balance.safe === 0n;

  return (
    <>
      <section className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-lg bg-fern p-6 md:p-8">
          <p className="font-bold">Main balance</p>
          <p className="mt-3 text-xl font-bold tabular">{fmt(balance.active)}</p>
          <p className="mt-1 font-bold">{token.symbol}</p>
          <p className="mt-5">Covered by your protection.</p>
        </div>
        <div className="rounded-lg bg-mint p-6 md:p-8">
          <p className="font-bold">Safe balance</p>
          <p className="mt-3 text-xl font-bold tabular">{fmt(balance.safe)}</p>
          <p className="mt-1 font-bold">{token.symbol}</p>
          <p className="mt-5">Set aside. Protection moves money here.</p>
        </div>
      </section>

      <p className="text-stone">
        You also have <strong className="text-charcoal">{fmt(balance.wallet)} {token.symbol}</strong> in your wallet.{" "}
        {empty && (
          <Link href="/app/testnet" className="font-bold text-forest">
            Get free test {token.symbol}
          </Link>
        )}
      </p>

      <section className="mt-6 grid gap-6 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:gap-10">
        <div role="tablist" aria-label="What would you like to do?" className="grid grid-cols-2 gap-2 self-start md:grid-cols-1">
          {ACTIONS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              role="tab"
              aria-selected={id === action}
              onClick={() => setAction(id)}
              className={`flex items-center gap-3 rounded-md px-4 py-3.5 text-left font-bold ${id === action ? "bg-forest text-ivory" : "bg-mint hover:bg-fern"}`}
            >
              <Icon size={20} aria-hidden className="shrink-0" /> {label}
            </button>
          ))}
        </div>
        <div className="rounded-lg bg-mint p-6 md:p-8">
          <ActionForm key={action} action={action} balance={balance} />
        </div>
      </section>
    </>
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
  if (amount !== undefined && amount > source) parseError = "You don't have enough funds for this action.";
  if (amount === 0n) parseError = "Enter an amount above zero.";
  const needsApproval = action === "deposit" && amount !== undefined && balance.allowance < amount;
  const ready = amount !== undefined && !parseError;

  const copy = {
    deposit: { title: `Add ${token.symbol} to Sentra`, from: "From your wallet", label: "Add money", done: "Added to your main balance." },
    withdraw: { title: "Take money out", from: fromSafe ? "From your safe balance" : "From your main balance", label: "Take out", done: "Sent back to your wallet." },
    shield: { title: "Move to your safe balance", from: "From your main balance", label: "Move to safe", done: "Moved to your safe balance." },
    unshield: { title: "Move back to your main balance", from: "From your safe balance", label: "Move to main", done: "Moved back to your main balance." },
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
      <p className="text-l font-bold">{copy.title}</p>
      {action === "withdraw" && (
        <div className="mt-5 grid grid-cols-2 gap-2" role="radiogroup" aria-label="Take it from">
          {[false, true].map((s) => (
            <button
              key={String(s)}
              role="radio"
              aria-checked={fromSafe === s}
              onClick={() => setFromSafe(s)}
              className={`rounded-md px-4 py-3 text-s font-bold ${fromSafe === s ? "bg-fern" : "bg-ivory hover:bg-fern"}`}
            >
              {s ? "Safe balance" : "Main balance"}
            </button>
          ))}
        </div>
      )}
      <div className="mt-5">
        <Field
          label="Amount"
          inputMode="decimal"
          placeholder="0.00"
          value={value}
          onChange={(e) => setValue(e.target.value.trim())}
          suffix={token.symbol}
          error={value ? parseError : undefined}
          action={
            <button type="button" className="text-forest underline" onClick={() => setValue(formatUnits(source, token.decimals))}>
              Use all ({formatAmount(source, token.decimals, token.precision)})
            </button>
          }
        />
        <p className="mt-2 text-s text-stone">{copy.from}</p>
      </div>
      <div className="mt-6">
        {needsApproval ? (
          <>
            <p className="mb-3 text-s">
              First, give Sentra permission to use exactly {value} {token.symbol} from your wallet. Then add it.
            </p>
            <Button
              disabled={!ready || approveTx.busy}
              onClick={() =>
                approveTx.run({ chainId: vaultChain.id, address: token.address, abi: erc20Abi, functionName: "approve", args: [env.vault!, amount!] })
              }
            >
              {approveTx.busy ? "Waiting for your wallet…" : `Allow ${value} ${token.symbol}`}
            </Button>
          </>
        ) : (
          <Button disabled={!ready || tx.busy} onClick={submit}>
            {tx.busy ? "Waiting for your wallet…" : copy.label}
          </Button>
        )}
      </div>
      <TxStatus phase={approveTx.phase} hash={approveTx.hash} error={approveTx.error} chainId={vaultChain.id} successText="Permission given. Now you can add it." />
      <TxStatus phase={tx.phase} hash={tx.hash} error={tx.error} chainId={vaultChain.id} successText={copy.done} />
    </div>
  );
}

const txLabel: Record<VaultTx["kind"], string> = {
  deposit: "Added money",
  withdraw: "Took money out",
  shield: "Moved to safe",
  unshield: "Moved to main",
  protected: "Sentra moved your money",
  recovered: "You moved money to safety",
};

const txIcon: Record<VaultTx["kind"], LucideIcon> = {
  deposit: ArrowDownLeft,
  withdraw: ArrowUpRight,
  shield: ShieldCheck,
  unshield: Undo2,
  protected: ShieldCheck,
  recovered: ShieldCheck,
};

function History() {
  const { address } = useConnection();
  const history = useVaultHistory(address);
  const days: [string, VaultTx[]][] = [];
  for (const t of history.data ?? []) {
    const d = formatDay(t.timestamp) || "Earlier";
    const last = days[days.length - 1];
    if (last && last[0] === d) last[1].push(t);
    else days.push([d, [t]]);
  }
  return (
    <section>
      <h2 className="text-l font-bold">History</h2>
      {history.isLoading ? (
        <div className="mt-5">
          <Loading what="Looking up your history" />
        </div>
      ) : history.error ? (
        <div className="mt-5">
          <LoadError error={history.error} />
        </div>
      ) : days.length === 0 ? (
        <p className="mt-4 text-stone">Nothing here yet. When you add or move money, it&apos;ll show up here.</p>
      ) : (
        <div className="mt-6 grid gap-8">
          {days.map(([day, list]) => (
            <div key={day}>
              <h3 className="font-bold text-stone">{day}</h3>
              <ul className="mt-3 grid gap-1">
                {list.map((t) => {
                  const token = tokenByAddress(t.token);
                  const Icon = txIcon[t.kind];
                  const special = t.kind === "protected" || t.kind === "recovered";
                  return (
                    <li
                      key={`${t.hash}-${t.kind}-${t.ruleId ?? ""}`}
                      className={`grid grid-cols-[auto_1fr_auto] items-center gap-4 rounded-md px-3 py-3 ${special ? "bg-fern" : ""}`}
                    >
                      <span aria-hidden className={`flex h-10 w-10 items-center justify-center rounded-full ${special ? "bg-ivory" : "bg-mint"}`}>
                        <Icon size={18} />
                      </span>
                      <span className="min-w-0">
                        <span className="block font-bold">
                          {txLabel[t.kind]}
                          {t.kind === "withdraw" && <span className="font-normal"> from {t.fromSafe ? "safe" : "main"}</span>}
                        </span>
                        <span className="block text-s">
                          {formatTime(t.timestamp)}
                          {" · "}
                          {t.eventId ? (
                            <Link href={`/app/incidents/${t.eventId}?rule=${t.ruleId}`} className="font-bold">
                              See what happened
                            </Link>
                          ) : (
                            <ExternalTx chainId={vaultChain.id} hash={t.hash} label="Details" />
                          )}
                        </span>
                      </span>
                      <span className="text-right font-bold tabular">
                        {token ? `${formatAmount(t.amount, token.decimals, token.precision)} ${token.symbol}` : t.amount.toString()}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
