"use client";

import type { ReactNode } from "react";
import { useConnection } from "wagmi";
import { isConfigured } from "@/config/env";
import { errorMessage } from "@/lib/format";
import { WalletButton } from "@/wallet/WalletPanel";

export function PageTitle({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-10 flex flex-col gap-6 md:mb-14 md:flex-row md:items-end md:justify-between">
      <div className="max-w-2xl">
        <h1 className="text-l font-bold">{title}</h1>
        {children && <div className="mt-2 text-ash">{children}</div>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function Message({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="bg-mist px-6 py-8 md:px-8">
      <p className="font-bold">{title}</p>
      {children && <div className="mt-2 max-w-xl text-s">{children}</div>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Loading({ what = "Reading from the blockchain" }: { what?: string }) {
  return (
    <p role="status" className="py-6 text-s text-ash">
      {what}…
    </p>
  );
}

export function LoadError({ error }: { error: unknown }) {
  return (
    <Message title="Sentra couldn't read this from the network.">
      <p>{errorMessage(error)}</p>
      <p className="mt-2">This usually clears up on its own. The page retries automatically.</p>
    </Message>
  );
}

/** Renders children only when contracts are configured and a wallet is connected. */
export function RequireWallet({ children, purpose }: { children: ReactNode; purpose: string }) {
  const { isConnected } = useConnection();
  if (!isConfigured) {
    return (
      <Message title="Not connected to contracts yet.">
        This deployment has no contract addresses configured, so there is nothing to read. See the demonstration
        notice above.
      </Message>
    );
  }
  if (!isConnected) {
    return (
      <Message title="Connect your wallet to continue." action={<WalletButton />}>
        {purpose} Sentra never asks for your recovery phrase or private key.
      </Message>
    );
  }
  return <>{children}</>;
}

export function Mark({ tone }: { tone: "guard" | "ink" | "ash" }) {
  const bg = tone === "guard" ? "bg-guard" : tone === "ink" ? "bg-ink" : "bg-ash";
  return <span aria-hidden className={`inline-block h-2.5 w-2.5 shrink-0 ${bg}`} />;
}
