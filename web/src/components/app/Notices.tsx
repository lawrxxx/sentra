"use client";

import { useConnection } from "wagmi";
import { isConfigured } from "@/config/env";
import { networks } from "@/config/chains";

/** Shown across the app when contracts are not configured: the app is then a demonstration state only. */
export function ConfigNotice() {
  if (isConfigured) return null;
  return (
    <div className="bg-ink text-paper on-ink">
      <p className="mx-auto max-w-6xl px-5 py-3 text-s md:px-8">
        <strong>Demonstration state.</strong> Contract addresses are not configured for this deployment, so nothing
        here reads from or writes to a blockchain. Set the NEXT_PUBLIC_* contract variables to connect Sentra to its
        testnet contracts.
      </p>
    </div>
  );
}

export function NetworkNotice() {
  const { chainId, isConnected } = useConnection();
  if (!isConnected || chainId === undefined || chainId in networks) return null;
  return (
    <div className="bg-mist">
      <p className="mx-auto max-w-6xl px-5 py-3 text-s md:px-8">
        <strong>Your wallet is on a network Sentra doesn&apos;t use.</strong> Sentra reads your balances on its own,
        and will ask your wallet to switch to the right network when you take an action.
      </p>
    </div>
  );
}

export function TestnetStrip() {
  return (
    <p className="bg-mist">
      <span className="mx-auto block max-w-6xl px-5 py-2 text-s md:px-8">
        Testnet. Balances are test tokens with no value.
      </span>
    </p>
  );
}
