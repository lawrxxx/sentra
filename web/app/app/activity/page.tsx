"use client";

import { ArrowRight, Eye, Plus } from "lucide-react";
import Link from "next/link";
import { useConnection } from "wagmi";
import { NEEDS_ATTENTION, StageLabel, stageExplanation } from "@/components/app/IncidentStage";
import { protocolName } from "@/components/app/RuleSummary";
import { LoadError, Loading, Message, PageTitle, RequireWallet } from "@/components/app/States";
import { ButtonLink } from "@/components/ui/Button";
import { tokenByAddress } from "@/config/contracts";
import { useIncidents, useProtocols, type Incident, type Rule } from "@/hooks/useSentra";
import { formatAmount, formatDay, formatDuration, formatTime } from "@/lib/format";
import { kindPast, maskPhrase } from "@/lib/language";

export default function ActivityPage() {
  return (
    <>
      <PageTitle title="Activity">Everything Sentra has done for you, newest first.</PageTitle>
      <RequireWallet purpose="Connect your wallet to see what Sentra has been up to.">
        <Feed />
      </RequireWallet>
    </>
  );
}

type Entry =
  | { type: "incident"; at: number; incident: Incident }
  | { type: "rule-created"; at: number; rule: Rule }
  | { type: "rule-activated"; at: number; rule: Rule };

function Feed() {
  const { address } = useConnection();
  const incidents = useIncidents(address);
  const protocols = useProtocols();

  if (incidents.isLoading) return <Loading what="Catching up on what's happened" />;
  if (incidents.error) return <LoadError error={incidents.error} />;

  const rules = incidents.rules.data ?? [];
  const entries: Entry[] = [
    ...(incidents.data ?? []).map((i) => ({ type: "incident" as const, at: i.signal.timestamp, incident: i })),
    ...rules.map((r) => ({ type: "rule-created" as const, at: r.createdAt, rule: r })),
    ...rules.filter((r) => r.trackedAt).map((r) => ({ type: "rule-activated" as const, at: r.trackedAt!, rule: r })),
  ].sort((a, b) => b.at - a.at);

  if (entries.length === 0) {
    return (
      <Message title="Nothing has happened yet." action={<ButtonLink href="/app/protect">Set up protection</ButtonLink>}>
        Once you set up protection, you&apos;ll see everything Sentra does here.
      </Message>
    );
  }

  const days: [string, Entry[]][] = [];
  for (const e of entries) {
    const d = formatDay(e.at);
    const last = days[days.length - 1];
    if (last && last[0] === d) last[1].push(e);
    else days.push([d, [e]]);
  }

  return (
    <div className="grid gap-12">
      {days.map(([day, list]) => (
        <section key={day}>
          <h2 className="font-bold text-stone">{day}</h2>
          <ol className="mt-4 grid gap-3">
            {list.map((e) =>
              e.type === "incident" ? (
                <IncidentEntry key={`i-${e.incident.eventId}-${e.incident.rule.id}`} inc={e.incident} name={protocolName(protocols.data, e.incident.signal.protocolId)} />
              ) : (
                <li key={`${e.type}-${e.rule.id}`} className="grid grid-cols-[auto_1fr] gap-4 px-1 py-2 md:px-5">
                  <span aria-hidden className="flex h-10 w-10 items-center justify-center rounded-full bg-mint">
                    {e.type === "rule-created" ? <Plus size={18} /> : <Eye size={18} />}
                  </span>
                  <div>
                    <p className="font-bold">{e.type === "rule-created" ? "You set up protection" : "Sentra started watching"}</p>
                    <p className="text-s">
                      {formatTime(e.at)} ·{" "}
                      <Link href={`/app/rules/${e.rule.id}`}>
                        {protocolName(protocols.data, e.rule.protocolId)}, if it {maskPhrase(e.rule.triggerMask)}
                      </Link>
                    </p>
                  </div>
                </li>
              ),
            )}
          </ol>
        </section>
      ))}
    </div>
  );
}

function IncidentEntry({ inc, name }: { inc: Incident; name: string }) {
  const token = tokenByAddress(inc.rule.token);
  const attention = NEEDS_ATTENTION.includes(inc.stage);
  const steps = [
    { label: "Spotted", done: true },
    { label: "Sent", done: Boolean(inc.dispatch) || Boolean(inc.vaultEvent) || Boolean(inc.execution) },
    { label: "Received", done: Boolean(inc.vaultEvent) || Boolean(inc.execution) },
    {
      label: inc.stage === "failed" ? "Couldn't move" : inc.stage === "skipped" ? "Didn't apply" : inc.stage === "missed" ? "Didn't arrive" : "Moved",
      done: Boolean(inc.execution),
    },
  ];
  return (
    <li>
      <Link
        href={`/app/incidents/${inc.eventId}?rule=${inc.rule.id}`}
        className={`group block rounded-lg p-5 no-underline md:p-6 ${inc.stage === "completed" ? "bg-fern" : "bg-mint"}`}
      >
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
          <StageLabel stage={inc.stage} />
          <span className="text-s">{formatTime(inc.signal.timestamp)}</span>
        </div>
        <p className="mt-2 pl-[2.125rem]">
          {name} {kindPast(inc.signal.kind)}.{" "}
          {inc.stage === "completed" && inc.execution && token
            ? `Sentra moved ${formatAmount(inc.execution.amount, token.decimals, token.precision)} ${token.symbol} in ${formatDuration(inc.execution.latency)}.`
            : stageExplanation(inc)}
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-4 pl-[2.125rem]">
          <ol className="flex flex-wrap gap-x-4 gap-y-1 text-s" aria-label="Progress">
            {steps.map((s) => (
              <li key={s.label} className={`inline-flex items-center gap-1.5 ${s.done ? "font-bold" : "text-stone"}`}>
                <span aria-hidden className={`block h-2.5 w-2.5 rounded-full ${s.done ? "bg-forest" : "bg-ivory"}`} />
                {s.label}
                <span className="sr-only">{s.done ? "(done)" : "(not yet)"}</span>
              </li>
            ))}
          </ol>
          <span className="inline-flex items-center gap-1 font-bold text-forest group-hover:underline">
            {attention ? "Take a look" : "Details"} <ArrowRight size={18} aria-hidden />
          </span>
        </div>
      </Link>
    </li>
  );
}
