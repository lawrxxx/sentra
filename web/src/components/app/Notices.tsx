"use client";

import { useConnection } from "wagmi";
import { isConfigured } from "@/config/env";
import { networks } from "@/config/chains";

/** Shown across the app when contracts aren't linked: nothing reads from or writes to a blockchain. */
export function ConfigNotice() {
  if (isConfigured) return null;
  return (
    <div className="bg-fern">
      <p className="mx-auto max-w-6xl px-5 py-3 text-s md:px-8">
        <strong>Preview only.</strong> This copy of Sentra isn&apos;t linked to its contracts yet, so nothing here is
        real.
      </p>
    </div>
  );
}

export function NetworkNotice() {
  const { chainId, isConnected } = useConnection();
  if (!isConnected || chainId === undefined || chainId in networks) return null;
  return (
    <div className="mx-auto max-w-6xl px-5 md:px-8">
      <p className="mt-4 rounded-md bg-mint px-5 py-3 text-s">
        <strong>Your wallet is on a different network.</strong> That&apos;s fine. Sentra will ask your wallet to switch
        when you do something.
      </p>
    </div>
  );
}

export function TestnetStrip() {
  return (
    <p className="bg-mint">
      <span className="mx-auto block max-w-6xl px-5 py-2 text-s md:px-8">
        You&apos;re using the test version of Sentra. The tokens here have no real value.
      </span>
    </p>
  );
}
