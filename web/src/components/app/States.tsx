"use client";

import { Check, CircleAlert, Clock, Minus } from "lucide-react";
import type { ReactNode } from "react";
import { useConnection } from "wagmi";
import { isConfigured } from "@/config/env";
import { errorMessage } from "@/lib/format";
import { WalletButton } from "@/wallet/WalletPanel";

export function PageTitle({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-10 flex flex-col gap-5 md:mb-12 md:flex-row md:items-end md:justify-between">
      <div className="max-w-2xl">
        <h1 className="text-l font-bold">{title}</h1>
        {children && <div className="mt-2 text-stone">{children}</div>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

/** A friendly panel for empty states and gentle prompts. */
export function Message({
  title,
  children,
  action,
  tone = "mint",
}: {
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  tone?: "mint" | "fern";
}) {
  return (
    <div className={`rounded-lg px-6 py-7 md:px-8 md:py-8 ${tone === "fern" ? "bg-fern" : "bg-mint"}`}>
      <p className="text-l font-bold">{title}</p>
      {children && <div className="mt-2 max-w-xl">{children}</div>}
      {action && <div className="mt-6 flex flex-wrap gap-3">{action}</div>}
    </div>
  );
}

/** A calm placeholder while data loads: soft blocks in the shape of what's coming. */
export function Loading({ what = "Getting the latest from the network", rows = 3 }: { what?: string; rows?: number }) {
  return (
    <div role="status" aria-live="polite" className="py-2">
      <p className="text-stone">{what}…</p>
      <div aria-hidden className="mt-5 grid gap-3">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className={`h-14 rounded-md bg-mint ${i === rows - 1 ? "w-2/3" : ""}`} />
        ))}
      </div>
    </div>
  );
}

export function LoadError({ error }: { error: unknown }) {
  return (
    <Message title="We couldn't load this right now.">
      <p>{errorMessage(error)}</p>
      <p className="mt-2 text-stone">This usually sorts itself out. Sentra keeps trying in the background.</p>
    </Message>
  );
}

/** Renders children only when Sentra is set up and a wallet is connected. */
export function RequireWallet({ children, purpose }: { children: ReactNode; purpose: string }) {
  const { isConnected } = useConnection();
  if (!isConfigured) {
    return (
      <Message title="Sentra isn't switched on here yet.">
        This copy of Sentra hasn&apos;t been linked to its contracts, so there&apos;s nothing to show. Everything else on
        the site still works.
      </Message>
    );
  }
  if (!isConnected) {
    return (
      <section className="grid gap-8 rounded-lg bg-mint px-6 py-10 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] md:items-end md:px-10 md:py-14">
        <div>
          <h1 className="text-l font-bold">Let&apos;s get you connected.</h1>
          <p className="mt-3 max-w-lg">{purpose}</p>
          <p className="mt-3 max-w-lg text-stone">Sentra will never ask for your recovery phrase or private key.</p>
        </div>
        <div className="md:justify-self-end">
          <WalletButton size="large" />
        </div>
      </section>
    );
  }
  return <>{children}</>;
}

export type Tone = "good" | "working" | "attention" | "quiet";

/** A small round status marker. Shape and icon carry meaning as well as colour. */
export function StatusIcon({ tone, size = "m" }: { tone: Tone; size?: "m" | "l" }) {
  const Icon = tone === "good" ? Check : tone === "attention" ? CircleAlert : tone === "working" ? Clock : Minus;
  const colours =
    tone === "good" ? "bg-forest text-ivory" : tone === "attention" ? "bg-charcoal text-ivory" : tone === "working" ? "bg-fern text-charcoal" : "bg-mint text-stone";
  const dims = size === "l" ? "h-10 w-10" : "h-6 w-6";
  return (
    <span aria-hidden className={`inline-flex shrink-0 items-center justify-center rounded-full ${colours} ${dims}`}>
      <Icon size={size === "l" ? 22 : 14} strokeWidth={2.5} />
    </span>
  );
}
