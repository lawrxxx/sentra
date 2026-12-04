"use client";

import Link from "next/link";
import { useConnection } from "wagmi";
import { StageLabel, stageExplanation } from "@/components/app/IncidentStage";
import { protocolName } from "@/components/app/RuleSummary";
import { LoadError, Loading, Mark, Message, PageTitle, RequireWallet } from "@/components/app/States";
import { tokenByAddress } from "@/config/contracts";
import { useIncidents, useProtocols, type Incident, type Rule } from "@/hooks/useSentra";
import { formatAmount, formatDate, formatDuration } from "@/lib/format";
import { kindPast, maskPhrase } from "@/lib/language";

export default function ActivityPage() {
  return (
    <>
      <PageTitle title="Activity">
        Every step of every protection action, newest first. A detected risk and a completed withdrawal are shown as
        separate steps, because they are separate events on separate networks.
      </PageTitle>
      <RequireWallet purpose="Activity is shown for the rules your wallet created.">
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

  if (incidents.isLoading) return <Loading what="Reading Unichain Sepolia, Reactive Lasna and Base Sepolia" />;
  if (incidents.error) return <LoadError error={incidents.error} />;

  const rules = incidents.rules.data ?? [];
  const entries: Entry[] = [
    ...(incidents.data ?? []).map((i) => ({ type: "incident" as const, at: i.signal.timestamp, incident: i })),
    ...rules.map((r) => ({ type: "rule-created" as const, at: r.createdAt, rule: r })),
    ...rules.filter((r) => r.trackedAt).map((r) => ({ type: "rule-activated" as const, at: r.trackedAt!, rule: r })),
  ].sort((a, b) => b.at - a.at);

  if (entries.length === 0) {
    return <Message title="Nothing has happened yet.">Create a rule and its history will appear here.</Message>;
  }

  return (
    <ol className="grid gap-10">
      {entries.map((e) => {
        if (e.type === "incident") return <IncidentEntry key={`i-${e.incident.eventId}-${e.incident.rule.id}`} inc={e.incident} name={protocolName(protocols.data, e.incident.signal.protocolId)} />;
        return (
          <li key={`${e.type}-${e.rule.id}`} className="grid gap-1 md:grid-cols-[10rem_1fr] md:gap-8">
            <p className="tabular text-s text-ash">{formatDate(e.at)}</p>
            <div>
              <p className="flex items-center gap-2 font-bold">
                <Mark tone={e.type === "rule-activated" ? "guard" : "ink"} /> {e.type === "rule-created" ? "Rule created" : "Rule activated"}
              </p>
              <p className="text-s">
                <Link href={`/app/rules/${e.rule.id}`}>Rule {e.rule.id.toString()}</Link>: {protocolName(protocols.data, e.rule.protocolId)}, when it{" "}
                {maskPhrase(e.rule.triggerMask)}.
              </p>
              <p className="text-s text-ash">
                {e.type === "rule-created" ? "Saved in your vault on Base Sepolia." : "Sentra's monitor on Reactive Lasna confirmed it is watching."}
              </p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function IncidentEntry({ inc, name }: { inc: Incident; name: string }) {
  const token = tokenByAddress(inc.rule.token);
  const steps: { label: string; at?: number; done: boolean; note?: string }[] = [
    { label: "Risk event detected", at: inc.signal.timestamp, done: true, note: "Unichain Sepolia" },
    {
      label: "Reactive execution submitted",
      at: inc.dispatch?.handledAt,
      done: Boolean(inc.dispatch),
      note: inc.dispatch === undefined ? "Reactive Lasna (couldn't be reached)" : "Reactive Lasna",
    },
    { label: "Callback received", at: inc.vaultEvent?.firstReceivedAt, done: Boolean(inc.vaultEvent), note: "Base Sepolia" },
  ];
  return (
    <li className="grid gap-1 md:grid-cols-[10rem_1fr] md:gap-8">
      <p className="tabular text-s text-ash">{formatDate(inc.signal.timestamp)}</p>
      <Link href={`/app/incidents/${inc.eventId}?rule=${inc.rule.id}`} className="block bg-mist px-6 py-5 no-underline hover:bg-sage">
        <StageLabel stage={inc.stage} />
        <p className="mt-1">
          {name} {kindPast(inc.signal.kind)} · Rule {inc.rule.id.toString()}
        </p>
        <p className="mt-1 text-s">
          {inc.stage === "completed" && inc.execution && token
            ? `${formatAmount(inc.execution.amount, token.decimals, token.precision)} ${token.symbol} moved ${formatDuration(inc.execution.latency)} after the event.`
            : stageExplanation(inc)}
          {(inc.stage === "failed" || inc.stage === "missed") && <strong> Recovery available.</strong>}
        </p>
        <ol className="mt-4 grid gap-1 text-s">
          {steps.map((s) => (
            <li key={s.label} className={`flex flex-wrap gap-x-3 ${s.done ? "" : "text-ash"}`}>
              <span className="font-bold">{s.done ? s.label : `${s.label}: not yet`}</span>
              {s.done && s.at ? <span className="tabular">{formatDate(s.at)}</span> : null}
              <span className="text-ash">{s.note}</span>
            </li>
          ))}
        </ol>
      </Link>
    </li>
  );
}
