"use client";

import {
  ArrowDownLeft,
  ArrowUpRight,
  CircleAlert,
  Eye,
  Lock,
  LockOpen,
  ShieldCheck,
  ShieldPlus,
  Siren,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import type { Address } from "viem";
import { NEEDS_ATTENTION, STAGE_COPY, stageExplanation } from "@/components/app/IncidentStage";
import { protocolName } from "@/components/app/RuleSummary";
import type { Tone } from "@/components/ui/Status";
import { vaultChain } from "@/config/chains";
import { tokenByAddress } from "@/config/contracts";
import { useVaultHistory, type VaultTx } from "@/hooks/useHistory";
import { useIncidents, useProtocols, type Incident, type ProtocolInfo, type Rule } from "@/hooks/useSentra";
import { formatAmount, formatDay, formatDuration, formatTime } from "@/lib/format";
import { kindPast, maskPhrase } from "@/lib/language";
import { ExternalTx } from "@/components/ui/ExternalTx";

export type Category = "protection" | "money";

export type TimelineEntry = {
  key: string;
  at: number;
  category: Category;
  token?: Address;
  icon: LucideIcon;
  tone: Tone;
  title: string;
  body: string;
  amount?: string;
  href?: string;
  hash?: string;
  progress?: { label: string; done: boolean }[];
};

const MONEY: Record<Exclude<VaultTx["kind"], "protected" | "recovered">, { title: string; icon: LucideIcon; body: string }> = {
  deposit: { title: "Money added", icon: ArrowDownLeft, body: "From your wallet to your main balance." },
  withdraw: { title: "Withdrawal completed", icon: ArrowUpRight, body: "Sent back to your wallet." },
  shield: { title: "Moved to safe", icon: Lock, body: "From your main balance to your safe balance." },
  unshield: { title: "Moved to main", icon: LockOpen, body: "From your safe balance to your main balance." },
};

function incidentEntry(inc: Incident, protocols?: ProtocolInfo[]): TimelineEntry {
  const token = tokenByAddress(inc.rule.token);
  const name = protocolName(protocols, inc.signal.protocolId);
  const copy = STAGE_COPY[inc.stage];
  const inFlight = ["detected", "submitted", "received"].includes(inc.stage);
  const title =
    inc.stage === "completed"
      ? "Funds moved"
      : inc.stage === "detected"
        ? "Problem detected"
        : inc.stage === "submitted" || inc.stage === "received"
          ? "Protection triggered"
          : copy.label;
  return {
    key: `i-${inc.eventId}-${inc.rule.id}`,
    at: inc.signal.timestamp,
    category: "protection",
    token: inc.rule.token,
    icon: inc.stage === "completed" || inc.stage === "recovered" ? ShieldCheck : NEEDS_ATTENTION.includes(inc.stage) ? CircleAlert : Siren,
    tone: copy.tone,
    title,
    body:
      `${name} ${kindPast(inc.signal.kind)}. ` +
      (inc.stage === "completed" ? "Protection triggered. " : "") +
      (inc.stage === "completed" && inc.execution && token
        ? `Sentra moved your money in ${formatDuration(inc.execution.latency)}.`
        : stageExplanation(inc)),
    amount:
      (inc.stage === "completed" || inc.stage === "recovered") && inc.execution && token
        ? `${formatAmount(inc.execution.amount, token.decimals, token.precision)} ${token.symbol}`
        : undefined,
    href: `/app/incidents/${inc.eventId}?rule=${inc.rule.id}`,
    progress: inFlight
      ? [
          { label: "Spotted", done: true },
          { label: "Sent", done: Boolean(inc.dispatch) || Boolean(inc.vaultEvent) },
          { label: "Received", done: Boolean(inc.vaultEvent) },
          { label: "Moved", done: false },
        ]
      : undefined,
  };
}

export function buildTimeline({
  incidents,
  rules,
  txs,
  protocols,
}: {
  incidents: Incident[];
  rules: Rule[];
  txs: VaultTx[];
  protocols?: ProtocolInfo[];
}): TimelineEntry[] {
  const entries: TimelineEntry[] = [
    ...incidents.map((i) => incidentEntry(i, protocols)),
    ...rules.map((r) => ({
      key: `c-${r.id}`,
      at: r.createdAt,
      category: "protection" as const,
      icon: ShieldPlus,
      tone: "quiet" as const,
      title: "Protection turned on",
      body: `For ${protocolName(protocols, r.protocolId)}, if it ${maskPhrase(r.triggerMask)}.`,
      href: `/app/rules/${r.id}`,
    })),
    ...rules
      .filter((r) => r.trackedAt)
      .map((r) => ({
        key: `t-${r.id}`,
        at: r.trackedAt!,
        category: "protection" as const,
        icon: Eye,
        tone: "good" as const,
        title: "Sentra started watching",
        body: `Keeping an eye on ${protocolName(protocols, r.protocolId)} for you.`,
        href: `/app/rules/${r.id}`,
      })),
    // Protection moves already appear as incidents above, so only everyday money moves are added here.
    ...txs
      .filter((t): t is VaultTx & { kind: keyof typeof MONEY } => t.kind in MONEY && t.timestamp !== undefined)
      .map((t) => {
        const token = tokenByAddress(t.token);
        const m = MONEY[t.kind];
        return {
          key: `m-${t.hash}-${t.kind}`,
          at: t.timestamp!,
          category: "money" as const,
          token: t.token,
          icon: m.icon,
          tone: "quiet" as const,
          title: m.title,
          body: t.kind === "withdraw" ? `From your ${t.fromSafe ? "safe" : "main"} balance to your wallet.` : m.body,
          amount: token ? `${formatAmount(t.amount, token.decimals, token.precision)} ${token.symbol}` : undefined,
          hash: t.hash,
        };
      }),
  ];
  return entries.sort((a, b) => b.at - a.at);
}

/** Everything that has happened for this wallet, built from the chain. */
export function useTimeline(account?: Address) {
  const incidents = useIncidents(account);
  const history = useVaultHistory(account);
  const protocols = useProtocols();
  // Money history comes from log scans, which some RPCs limit. If it fails, still show protection events (read from
  // contract state) and say that money movements are missing, rather than showing nothing.
  const historyUnavailable = Boolean(history.error) && !history.data;
  const entries =
    incidents.data && (history.data || historyUnavailable)
      ? buildTimeline({ incidents: incidents.data, rules: incidents.rules.data ?? [], txs: history.data ?? [], protocols: protocols.data })
      : undefined;
  return {
    entries,
    incidents,
    historyUnavailable,
    isLoading: incidents.isLoading || (history.isLoading && !historyUnavailable),
    error: incidents.error,
  };
}

const toneColours: Record<Tone, string> = {
  good: "bg-forest text-card",
  working: "bg-ink text-card",
  attention: "bg-clay text-card",
  quiet: "bg-sand text-ink",
};

export function Timeline({ entries, grouped = true }: { entries: TimelineEntry[]; grouped?: boolean }) {
  const days: [string, TimelineEntry[]][] = [];
  for (const e of entries) {
    const d = grouped ? formatDay(e.at) || "Earlier" : "";
    const last = days[days.length - 1];
    if (last && last[0] === d) last[1].push(e);
    else days.push([d, [e]]);
  }
  return (
    <div className="grid gap-6">
      {days.map(([day, list]) => (
        <section key={day || "all"} aria-label={day || "Recent"}>
          {day && <h3 className="eyebrow mb-2 font-bold">{day}</h3>}
          <ol>
            {list.map((e, i) => (
              <TimelineItem key={e.key} entry={e} last={i === list.length - 1} />
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}

function TimelineItem({ entry: e, last }: { entry: TimelineEntry; last: boolean }) {
  const Icon = e.icon;
  const inner = (
    <>
      <span className="relative flex justify-center">
        <span aria-hidden className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full ${toneColours[e.tone]}`}>
          <Icon size={15} strokeWidth={2.25} />
        </span>
        {!last && <span aria-hidden className="absolute bottom-[-0.5rem] top-8 w-px bg-sand" />}
      </span>
      <span className="min-w-0 pb-5">
        <span className="flex items-baseline justify-between gap-3">
          <span className={`font-bold ${e.tone === "attention" ? "text-clay" : ""}`}>{e.title}</span>
          {e.amount ? (
            <span className={`tabular shrink-0 font-bold ${e.category === "protection" ? "text-forest" : ""}`}>{e.amount}</span>
          ) : (
            <span className="shrink-0 text-s text-muted">{formatTime(e.at)}</span>
          )}
        </span>
        <span className="mt-0.5 block text-s text-muted">{e.body}</span>
        {e.progress && (
          <span className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-s" aria-label="Progress">
            {e.progress.map((p) => (
              <span key={p.label} className={`inline-flex items-center gap-1.5 ${p.done ? "font-bold" : "text-muted"}`}>
                <span aria-hidden className={`block h-2 w-2 rounded-full ${p.done ? "bg-forest" : "bg-sand"}`} />
                {p.label}
                <span className="sr-only">{p.done ? "(done)" : "(not yet)"}</span>
              </span>
            ))}
          </span>
        )}
        {(e.amount || e.hash) && (
          <span className="mt-0.5 flex flex-wrap gap-x-3 text-s text-muted">
            {e.amount && <span>{formatTime(e.at)}</span>}
            {e.hash && <ExternalTx chainId={vaultChain.id} hash={e.hash} label="Check on Basescan" />}
          </span>
        )}
      </span>
    </>
  );
  const row = "grid grid-cols-[2rem_1fr] gap-3.5 rounded-sm";
  return (
    <li>
      {e.href ? (
        <Link href={e.href} className={`${row} -mx-2 px-2 pt-2 no-underline hover:bg-card`}>
          {inner}
        </Link>
      ) : (
        <div className={`${row} -mx-2 px-2 pt-2`}>{inner}</div>
      )}
    </li>
  );
}
