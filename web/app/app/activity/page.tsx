"use client";

import { ArrowUpRight, Eye, ShieldCheck, ShieldPlus, Siren } from "lucide-react";
import { useState } from "react";
import { useConnection } from "wagmi";
import { Empty, LoadError, Loading, PageHeader, WalletGate } from "@/components/app/States";
import { Timeline, useTimeline, type Category } from "@/components/app/Timeline";
import { ButtonLink } from "@/components/ui/Button";
import { Segmented } from "@/components/ui/Segmented";
import { StatusText } from "@/components/ui/Status";

export default function ActivityPage() {
  return (
    <>
      <PageHeader title="Activity">Everything that has happened to your money and your protection, newest first.</PageHeader>
      <WalletGate unlocks="Connect your wallet to see your activity." preview={<Legend />}>
        <Feed />
      </WalletGate>
    </>
  );
}

/** Before connecting: what kinds of things show up here. */
function Legend() {
  const kinds = [
    { icon: ShieldPlus, title: "Protection turned on", body: "When you set up or change a protection." },
    { icon: Eye, title: "Sentra started watching", body: "When Sentra confirms it's keeping an eye on things." },
    { icon: Siren, title: "Problem detected", body: "When a protocol you watch raises a warning." },
    { icon: ShieldCheck, title: "Funds moved", body: "When your vault moves money where you asked, and how long it took." },
    { icon: ArrowUpRight, title: "Withdrawal completed", body: "Every time you add, move or take out money." },
  ];
  return (
    <section aria-labelledby="legend" className="rounded-md bg-navy px-5 py-6 sm:px-6">
      <h2 id="legend" className="display text-l">
        What you&apos;ll see here
      </h2>
      <ul className="mt-4 grid gap-x-8 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
        {kinds.map(({ icon: Icon, title, body }) => (
          <li key={title} className="grid grid-cols-[2rem_1fr] gap-3">
            <span aria-hidden className="flex h-8 w-8 items-center justify-center rounded-full bg-slate">
              <Icon size={15} />
            </span>
            <span>
              <span className="block font-bold">{title}</span>
              <span className="block text-s text-muted">{body}</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-5 text-s text-muted">Every step links to the public record, so you can check it yourself.</p>
    </section>
  );
}

type Filter = "all" | Category;

function Feed() {
  const { address } = useConnection();
  const timeline = useTimeline(address);
  const [filter, setFilter] = useState<Filter>("all");

  if (timeline.isLoading) return <Loading what="Catching up on what's happened" />;
  if (timeline.error) return <LoadError error={timeline.error} />;

  const all = timeline.entries ?? [];
  if (all.length === 0) {
    return (
      <Empty
        title="Nothing has happened yet."
        action={
          <>
            <ButtonLink href="/app/vault" size="s">
              Add money
            </ButtonLink>
            <ButtonLink href="/app/protect" size="s" variant="secondary">
              Set up protection
            </ButtonLink>
          </>
        }
      >
        When you add money or set up protection, it shows up here, along with anything Sentra does for you.
      </Empty>
    );
  }
  const entries = filter === "all" ? all : all.filter((e) => e.category === filter);

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,7fr)_minmax(16rem,3fr)]">
      <div className="min-w-0">
      <Segmented
        role="tablist"
        label="Show"
        value={filter}
        onChange={setFilter}
        options={[
          { value: "all", label: "All" },
          { value: "protection", label: "Protection" },
          { value: "money", label: "Money" },
        ]}
      />
      {timeline.historyUnavailable && (
        <p className="mt-4 text-s text-muted">
          Money you added, moved or withdrew can&apos;t be loaded right now, so only protection events are shown. Sentra keeps trying.
        </p>
      )}
      <div className="mt-6">
        {entries.length === 0 ? (
          <Empty title={filter === "money" ? "No money moves yet" : "No protection events yet"}>
            {filter === "money" ? "Adding, moving and withdrawing money shows up here." : "Setting up protection, and anything Sentra does, shows up here."}
          </Empty>
        ) : (
          <Timeline entries={entries} />
        )}
      </div>
      </div>
      <aside className="hidden lg:block">
        <div className="sticky top-10 rounded-md bg-navy px-5 py-5">
          <p className="font-bold">Reading this page</p>
          <ul className="mt-3 grid gap-2.5">
            <li><StatusText tone="done">Done</StatusText><span className="block text-s text-muted">Finished and recorded on the network.</span></li>
            <li><StatusText tone="good">Watching</StatusText><span className="block text-s text-muted">Sentra is keeping an eye on a protocol for you.</span></li>
            <li><StatusText tone="triggered">Protection triggered</StatusText><span className="block text-s text-muted">A warning you chose appeared, and Sentra is acting on it.</span></li>
            <li><StatusText tone="working">In progress</StatusText><span className="block text-s text-muted">Sentra is still working on it. Your money hasn&apos;t moved yet.</span></li>
            <li><StatusText tone="attention">Needs you</StatusText><span className="block text-s text-muted">Something didn&apos;t go to plan. Open it to see what you can do.</span></li>
          </ul>
          <p className="mt-4 text-s text-muted">Open any protection event to follow each step and check it on a public explorer.</p>
        </div>
      </aside>
    </div>
  );
}
