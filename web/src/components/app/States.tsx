"use client";

import { ArrowLeft, KeyRound } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { useConnection } from "wagmi";
import { isConfigured } from "@/config/env";
import { errorMessage } from "@/lib/format";
import { ConnectButton } from "@/wallet/WalletPanel";

export { StatusIcon, StatusText, type Tone } from "@/components/ui/Status";

/** The top of every app page: a serif title, one line of context, and an optional action. */
export function PageHeader({
  title,
  children,
  action,
  back,
}: {
  title: ReactNode;
  children?: ReactNode;
  action?: ReactNode;
  back?: { href: string; label: string };
}) {
  return (
    <header className="mb-8 lg:mb-10">
      {back && (
        <Link href={back.href} className="mb-4 inline-flex items-center gap-1.5 text-s font-bold text-muted no-underline hover:text-fg">
          <ArrowLeft size={16} aria-hidden /> {back.label}
        </Link>
      )}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <h1 className="display text-xl">{title}</h1>
          {children && <div className="mt-2 text-muted">{children}</div>}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
    </header>
  );
}

/** A section heading with an optional link on the right. */
export function SectionHeading({ title, action, id }: { title: string; action?: ReactNode; id?: string }) {
  return (
    <div className="mb-3 flex items-baseline justify-between gap-4">
      <h2 id={id} className="display text-l">
        {title}
      </h2>
      {action}
    </div>
  );
}

export function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="text-s font-bold text-lime no-underline hover:underline">
      {children}
    </Link>
  );
}

/** For empty lists: a plain explanation and, if there is one, the next thing to do. */
export function Empty({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="rounded-md bg-navy px-5 py-6 sm:px-6">
      <p className="font-bold">{title}</p>
      {children && <div className="mt-1 max-w-xl text-muted">{children}</div>}
      {action && <div className="mt-4 flex flex-wrap gap-2">{action}</div>}
    </div>
  );
}

/** A calm placeholder while data loads: quiet bars in the shape of what's coming. */
export function Loading({ what = "Getting the latest from the network", rows = 3 }: { what?: string; rows?: number }) {
  return (
    <div role="status" aria-live="polite">
      <p className="text-s text-muted">{what}…</p>
      <div aria-hidden className="mt-3 grid gap-2">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className={`h-12 rounded-sm bg-slate ${i === rows - 1 ? "w-2/3" : ""}`} />
        ))}
      </div>
    </div>
  );
}

export function LoadError({ error }: { error: unknown }) {
  return (
    <div role="alert" className="rounded-md bg-coralwash px-5 py-5">
      <p className="font-bold">We couldn&apos;t load this right now.</p>
      <p className="mt-1">{errorMessage(error)}</p>
      <p className="mt-1 text-s text-muted">This usually sorts itself out. Sentra keeps trying in the background.</p>
    </div>
  );
}

export type Gate = "unconfigured" | "disconnected" | "connected";

export function useGate(): Gate {
  const { isConnected } = useConnection();
  if (!isConfigured) return "unconfigured";
  return isConnected ? "connected" : "disconnected";
}

/**
 * Shows the page's own content when a wallet is connected. Otherwise shows the page's preview,
 * which explains what's here, with one compact prompt to connect.
 */
export function WalletGate({ children, preview, unlocks }: { children: ReactNode; preview?: ReactNode; unlocks: string }) {
  const gate = useGate();
  if (gate === "connected") return <>{children}</>;
  return (
    <div className="grid gap-8">
      {gate === "unconfigured" ? (
        <div className="rounded-md bg-navy px-5 py-5 sm:px-6">
          <p className="font-bold">Sentra isn&apos;t switched on here yet.</p>
          <p className="mt-1 text-muted">This copy hasn&apos;t been linked to its contracts, so there&apos;s nothing to show.</p>
        </div>
      ) : (
        <ConnectPrompt>{unlocks}</ConnectPrompt>
      )}
      {preview}
    </div>
  );
}

/** One compact, consistent prompt to connect, used on every page. */
export function ConnectPrompt({ children }: { children: ReactNode }) {
  return (
    <section aria-label="Connect your wallet" className="flex flex-col gap-4 rounded-md bg-navy px-5 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
      <div className="max-w-xl">
        <p className="font-bold">{children}</p>
        <p className="mt-1 flex items-center gap-2 text-s text-muted">
          <KeyRound size={14} aria-hidden className="shrink-0" /> Only your public address is shared. Sentra never asks for your recovery phrase.
        </p>
      </div>
      <ConnectButton className="shrink-0" />
    </section>
  );
}

/** A labelled figure, used for balances and facts. */
export function Figure({ label, value, unit, size = "m" }: { label: string; value: ReactNode; unit?: ReactNode; size?: "m" | "l" }) {
  return (
    <div>
      <dt className="eyebrow">{label}</dt>
      <dd className={`tabular ${size === "l" ? "display mt-0.5 text-l" : "mt-0.5 font-bold"}`}>
        {value}
        {unit && <span className="ml-1.5 text-s font-bold text-muted">{unit}</span>}
      </dd>
    </div>
  );
}
