"use client";

import { useConnection } from "wagmi";
import { isConfigured } from "@/config/env";
import { networks } from "@/config/chains";

/** Shown across the app when contracts aren't linked: nothing reads from or writes to a blockchain. */
export function ConfigNotice() {
  if (isConfigured) return null;
  return (
    <p className="mb-6 rounded-sm bg-coralwash px-4 py-3 text-s">
      <strong>Preview only.</strong> This copy of Sentra isn&apos;t linked to its contracts yet, so nothing here is real.
    </p>
  );
}

export function NetworkNotice() {
  const { chainId, isConnected } = useConnection();
  if (!isConnected || chainId === undefined || chainId in networks) return null;
  return (
    <p className="mb-6 rounded-sm bg-slate px-4 py-3 text-s">
      <strong>Your wallet is on a different network.</strong> That&apos;s fine. Sentra will ask your wallet to switch when
      you do something.
    </p>
  );
}

/** A quiet reminder at the foot of every app page. */
export function TestnetNote() {
  return (
    <p className="mt-16 text-s text-muted">
      You&apos;re using the test version of Sentra on public test networks. The tokens here have no real value.
    </p>
  );
}
