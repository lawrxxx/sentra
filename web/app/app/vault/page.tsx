"use client";

import { ArrowDownLeft, ArrowUpRight, Lock, LockOpen, Wallet } from "lucide-react";
import { useState } from "react";
import { useConnection } from "wagmi";
import { MONEY_COPY, MoneyForm, type MoneyAction } from "@/components/app/MoneyForm";
import { isOn } from "@/components/app/RuleStatus";
import { Empty, LoadError, Loading, PageHeader, SectionHeading, TextLink, WalletGate } from "@/components/app/States";
import { Timeline, useTimeline } from "@/components/app/Timeline";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Segmented } from "@/components/ui/Segmented";
import { StatusText } from "@/components/ui/Status";
import { useBalances, useRules, type TokenBalance } from "@/hooks/useSentra";
import { formatAmount } from "@/lib/format";

export default function VaultPage() {
  return (
    <>
      <PageHeader title="Money">Two balances, both yours. Take money out whenever you like.</PageHeader>
      <WalletGate unlocks="Connect your wallet to see your balances and add money." preview={<Preview />}>
        <Vault />
      </WalletGate>
    </>
  );
}

/** What this page holds, before a wallet is connected. */
function Preview() {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <BalanceExplainer icon={Wallet} title="Main balance" body="Money you add lands here. When you set up protection, this is the money it covers." />
      <BalanceExplainer
        icon={Lock}
        title="Safe balance"
        body="Money set aside. If something goes wrong, protection moves money here, and you can take it out anytime."
        safe
      />
    </div>
  );
}

function BalanceExplainer({ icon: Icon, title, body, safe }: { icon: typeof Lock; title: string; body: string; safe?: boolean }) {
  return (
    <div className={`rounded-md px-5 py-5 ${safe ? "bg-limewash" : "bg-navy"}`}>
      <Icon size={18} aria-hidden className={safe ? "text-lime" : "text-muted"} />
      <p className="mt-3 font-bold">{title}</p>
      <p className="mt-1 text-s text-muted">{body}</p>
    </div>
  );
}

function Vault() {
  const { address } = useConnection();
  const balances = useBalances(address);
  const rules = useRules(address);
  const [selected, setSelected] = useState(0);
  const [action, setAction] = useState<MoneyAction>("deposit");

  if (balances.isLoading) return <Loading what="Getting your balances" />;
  if (balances.error || !balances.data) return <LoadError error={balances.error} />;
  const b = balances.data[selected] ?? balances.data[0];
  if (!b) return null;

  const covered = (rules.data ?? []).some((r) => isOn(r) && r.token.toLowerCase() === b.token.address.toLowerCase());
  const pick = (a: MoneyAction) => {
    setAction(a);
    // On smaller screens the form sits below the balances, so bring it into view.
    if (window.innerWidth < 1024) {
      requestAnimationFrame(() => document.getElementById("money-action")?.scrollIntoView({ block: "start" }));
    }
  };
  const empty = b.wallet === 0n && b.active === 0n && b.safe === 0n;

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,7fr)_minmax(19rem,4fr)] lg:items-start">
        <section aria-label="Balances" className="grid gap-5 lg:col-start-1">
          {balances.data.length > 1 && (
            <div>
              <Segmented
                role="tablist"
                label="Token"
                value={selected}
                onChange={setSelected}
                options={balances.data.map((x, i) => ({ value: i, label: x.token.symbol }))}
              />
            </div>
          )}
          <Balances balance={b} covered={covered} onAction={pick} />
        </section>

      <aside id="money-action" className="scroll-mt-20 lg:sticky lg:top-10 lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <div className="rounded-md bg-navy p-5 sm:p-6">
          <h2 className="display text-l">
            {MONEY_COPY[action].title} <span className="text-muted">{b.token.symbol}</span>
          </h2>
          <div className="mt-2">
            <MoneyForm key={`${action}-${b.token.symbol}`} action={action} balance={b} />
          </div>
        </div>
        {empty && (
          <p className="mt-4 px-1 text-s text-muted">
            No {b.token.symbol} yet? <TextLink href="/app/testnet">Get free test tokens</TextLink>
          </p>
        )}
      </aside>

      <div className="lg:col-start-1">
        <MoneyHistory token={b} />
      </div>
    </div>
  );
}

function Balances({ balance, covered, onAction }: { balance: TokenBalance; covered: boolean; onAction: (a: MoneyAction) => void }) {
  const { token } = balance;
  const fmt = (v: bigint) => formatAmount(v, token.decimals, token.precision);
  return (
    <>
      <div>
        <p className="eyebrow">Total in Sentra</p>
        <p className="display tabular mt-1 text-xl">
          {fmt(balance.active + balance.safe)} <span className="text-l text-muted">{token.symbol}</span>
        </p>
        <div className="mt-5 flex flex-wrap gap-2">
          <Button onClick={() => onAction("deposit")}>
            <ArrowDownLeft size={18} aria-hidden /> Add money
          </Button>
          <Button variant="secondary" onClick={() => onAction("withdraw")}>
            <ArrowUpRight size={18} aria-hidden /> Withdraw
          </Button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex flex-col rounded-md bg-navy px-5 py-5">
          <div className="flex items-center justify-between gap-3">
            <p className="font-bold">Main balance</p>
            {covered ? <StatusText tone="good">Protected</StatusText> : <StatusText tone="quiet">Not protected</StatusText>}
          </div>
          <p className="display tabular mt-3 text-l">
            {fmt(balance.active)} <span className="text-s text-muted">{token.symbol}</span>
          </p>
          <p className="mt-1 text-s text-muted">{covered ? "Covered by your protection." : "Set up protection to cover this money."}</p>
          <div className="mt-auto flex flex-wrap gap-x-5 gap-y-1 pt-4">
            <Button variant="quiet" size="s" onClick={() => onAction("shield")} disabled={balance.active === 0n}>
              <Lock size={15} aria-hidden /> Move to safe
            </Button>
            {!covered && (
              <ButtonLink variant="quiet" size="s" href="/app/protect">
                Set up protection
              </ButtonLink>
            )}
          </div>
        </div>
        <div className="flex flex-col rounded-md bg-limewash px-5 py-5">
          <div className="flex items-center justify-between gap-3">
            <p className="font-bold">Safe balance</p>
            <Lock size={16} aria-hidden className="text-lime" />
          </div>
          <p className="display tabular mt-3 text-l">
            {fmt(balance.safe)} <span className="text-s text-muted">{token.symbol}</span>
          </p>
          <p className="mt-1 text-s text-muted">Set aside. Protection moves money here.</p>
          <div className="mt-auto pt-4">
            <Button variant="quiet" size="s" onClick={() => onAction("unshield")} disabled={balance.safe === 0n}>
              <LockOpen size={15} aria-hidden /> Move to main
            </Button>
          </div>
        </div>
      </div>
      <p className="text-s text-muted">
        In your wallet, not in Sentra:{" "}
        <strong className="tabular text-fg">
          {fmt(balance.wallet)} {token.symbol}
        </strong>
      </p>
    </>
  );
}

function MoneyHistory({ token }: { token: TokenBalance }) {
  const { address } = useConnection();
  const timeline = useTimeline(address);
  const entries = (timeline.entries ?? []).filter((e) => e.amount && e.token?.toLowerCase() === token.token.address.toLowerCase());
  return (
    <section>
      <SectionHeading title="History" action={<TextLink href="/app/activity">All activity</TextLink>} />
      {timeline.isLoading ? (
        <Loading what="Looking up your history" />
      ) : timeline.error ? (
        <LoadError error={timeline.error} />
      ) : entries.length === 0 ? (
        <Empty title={`No ${token.token.symbol} history yet`}>
          When you add, move or withdraw {token.token.symbol}, it shows up here.
        </Empty>
      ) : (
        <Timeline entries={entries.slice(0, 12)} />
      )}
    </section>
  );
}
