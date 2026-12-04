"use client";

import { useState } from "react";
import { erc20Abi, formatUnits, parseUnits } from "viem";
import { sentraVaultAbi } from "@/abi/SentraVault";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Segmented } from "@/components/ui/Segmented";
import { TxStatus } from "@/components/ui/TxStatus";
import { vaultChain } from "@/config/chains";
import { env } from "@/config/env";
import type { TokenBalance } from "@/hooks/useSentra";
import { useTx } from "@/hooks/useTx";
import { formatAmount } from "@/lib/format";

export type MoneyAction = "deposit" | "withdraw" | "shield" | "unshield";

export const MONEY_COPY: Record<MoneyAction, { title: string; button: string; done: string; explain: string }> = {
  deposit: {
    title: "Add money",
    button: "Add money",
    done: "Added to your main balance.",
    explain: "Money you add goes to your main balance, where your protection covers it.",
  },
  withdraw: {
    title: "Withdraw",
    button: "Withdraw",
    done: "Sent back to your wallet.",
    explain: "Take money out to your wallet whenever you like. There's no waiting period.",
  },
  shield: {
    title: "Move to safe",
    button: "Move to safe",
    done: "Moved to your safe balance.",
    explain: "Set money aside. Your safe balance is where protection moves money to.",
  },
  unshield: {
    title: "Move to main",
    button: "Move to main",
    done: "Moved back to your main balance.",
    explain: "Bring money back to your main balance, where your protection covers it.",
  },
};

/** The form behind every money action: amount, permission if needed, then the action itself. */
export function MoneyForm({ action, balance }: { action: MoneyAction; balance: TokenBalance }) {
  const { token } = balance;
  const [value, setValue] = useState("");
  const [fromSafe, setFromSafe] = useState(false);
  const approveTx = useTx();
  const tx = useTx();
  const copy = MONEY_COPY[action];

  const source =
    action === "deposit" ? balance.wallet : action === "withdraw" ? (fromSafe ? balance.safe : balance.active) : action === "shield" ? balance.active : balance.safe;
  const sourceName =
    action === "deposit" ? "your wallet" : action === "withdraw" ? (fromSafe ? "your safe balance" : "your main balance") : action === "shield" ? "your main balance" : "your safe balance";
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

  const submit = async () => {
    if (!amount) return;
    if (action === "withdraw") {
      await tx.run({ chainId: vaultChain.id, address: env.vault!, abi: sentraVaultAbi, functionName: "withdraw", args: [token.address, amount, fromSafe] });
    } else {
      await tx.run({ chainId: vaultChain.id, address: env.vault!, abi: sentraVaultAbi, functionName: action, args: [token.address, amount] });
    }
    setValue("");
  };

  return (
    <div>
      <p className="text-s text-muted">{copy.explain}</p>
      {action === "withdraw" && (
        <div className="mt-4">
          <Segmented
            label="Take it from"
            value={fromSafe ? "safe" : "main"}
            onChange={(v) => setFromSafe(v === "safe")}
            options={[
              { value: "main", label: "Main balance" },
              { value: "safe", label: "Safe balance" },
            ]}
          />
        </div>
      )}
      <div className="mt-4">
        <Field
          large
          label="Amount"
          inputMode="decimal"
          placeholder="0.00"
          value={value}
          onChange={(e) => setValue(e.target.value.trim())}
          suffix={token.symbol}
          error={value ? parseError : undefined}
          hint={`${formatAmount(source, token.decimals, token.precision)} ${token.symbol} available in ${sourceName}`}
          action={
            <button type="button" className="font-bold text-forest hover:underline" onClick={() => setValue(formatUnits(source, token.decimals))}>
              Use all
            </button>
          }
        />
      </div>
      <div className="mt-5">
        {needsApproval ? (
          <>
            <p className="mb-3 text-s">
              <strong>Step 1 of 2.</strong> Let Sentra use exactly {value} {token.symbol} from your wallet. Then add it.
            </p>
            <Button
              className="w-full"
              disabled={!ready || approveTx.busy}
              onClick={() =>
                approveTx.run({ chainId: vaultChain.id, address: token.address, abi: erc20Abi, functionName: "approve", args: [env.vault!, amount!] })
              }
            >
              {approveTx.busy ? "Waiting for your wallet…" : `Allow ${value} ${token.symbol}`}
            </Button>
          </>
        ) : (
          <Button className="w-full" disabled={!ready || tx.busy} onClick={submit}>
            {tx.busy ? "Waiting for your wallet…" : copy.button}
          </Button>
        )}
      </div>
      <TxStatus phase={approveTx.phase} hash={approveTx.hash} error={approveTx.error} chainId={vaultChain.id} successText="Permission given. Now you can add it." />
      <TxStatus phase={tx.phase} hash={tx.hash} error={tx.error} chainId={vaultChain.id} successText={copy.done} />
    </div>
  );
}
