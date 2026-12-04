import type { Metadata } from "next";
import { SiteFooter } from "@/components/marketing/SiteFooter";
import { SiteHeader } from "@/components/marketing/SiteHeader";
import { PageIntro, Passage } from "@/components/marketing/Prose";
import { ButtonLink } from "@/components/ui/Button";

export const metadata: Metadata = { title: "Security and transparency" };

export default function Security() {
  return (
    <>
      <SiteHeader />
      <main>
        <PageIntro title="security and transparency">
          <p>
            Protection is only worth having if you know exactly what it can and cannot do. This page explains both,
            without the fine print.
          </p>
        </PageIntro>

        <Passage title="How protection rules work">
          <p>
            A rule is a record in your vault contract on Base Sepolia. It names one protocol, the signals that trigger
            it, the share of your active balance to move, an optional limit, and a destination. Only you can create,
            change or turn off your rules.
          </p>
          <p>
            Sentra&apos;s monitor on Reactive Lasna keeps its own copy of which rules are armed by following your
            vault&apos;s events. A new rule shows as pending until the monitor confirms it. If the monitor has not
            confirmed a rule, it cannot trigger it.
          </p>
        </Passage>

        <Passage title="What you authorise">
          <p>
            When you deposit, you approve the vault to take that token from your wallet, then deposit an amount you
            choose. When you activate a rule, you authorise one thing: if the named event happens, the vault may move
            up to the amount the rule describes from your active balance to the destination you set.
          </p>
          <p>You never share a recovery phrase or private key. Sentra will never ask for either.</p>
        </Passage>

        <Passage title="What Sentra can and cannot do">
          <ul className="grid gap-3">
            <li>
              <strong>Can</strong> move your active funds to your safe balance, your wallet, or an address you entered.
            </li>
            <li>
              <strong>Can</strong> act only when a protection action arrives from Reactive Network&apos;s callback
              delivery contract and was requested by Sentra&apos;s monitor contract.
            </li>
            <li>
              <strong>Cannot</strong> send your funds anywhere you did not choose, including to Sentra.
            </li>
            <li>
              <strong>Cannot</strong> stop you withdrawing. Withdrawals are always open to the owner of the funds.
            </li>
            <li>
              <strong>Cannot</strong> act on the same event twice. Each event has an identifier built from the network,
              contract, protocol, signal type and sequence number, and the vault records every rule it has handled for
              it.
            </li>
            <li>
              <strong>Cannot</strong> prevent an exploit or recover funds that have already left a protocol.
            </li>
          </ul>
        </Passage>

        <Passage title="How funds are stored">
          <p>
            Deposited tokens are held by the vault contract on Base Sepolia. The vault keeps two balances for each
            person and token: active and safe. Both are yours. Protection moves funds from active to the destination
            in your rule; you can move funds between the two yourself at any time.
          </p>
          <p>
            On testnet, Sentra supports two test tokens, tUSD and tETH, which you can claim for free. They have no
            value and cannot be exchanged for real money.
          </p>
        </Passage>

        <Passage title="Detected is not the same as done" id="detected-vs-done">
          <p>
            A protection action crosses three networks. Sentra shows each step separately: the risk was detected, the
            monitor submitted a protection action, the vault received it, and the funds moved. It only says your
            funds moved when the vault has recorded a completed withdrawal on-chain.
          </p>
          <p>
            Each step takes real time. Sentra measures it: every completed action records the seconds between the
            original event and the moment your funds moved.
          </p>
        </Passage>

        <Passage title="When an action fails">
          <p>
            The vault refuses protection actions that arrive more than an hour after the original event, because acting
            late on old information can do more harm than good. If that happens, or if a transfer to your destination
            fails, your funds stay in your active balance and the failure is recorded with its reason.
          </p>
          <p>
            You will see a recovery option: move the amount to your safe balance yourself in one step. You can also
            withdraw at any time. If a protection action never arrives at all, Sentra shows that too, once the time
            window has passed.
          </p>
        </Passage>

        <Passage title="What to keep in mind">
          <p>
            Sentra is testnet software and has not been audited. It reacts to signals a protocol publishes about
            itself; if a protocol never raises a signal, Sentra has nothing to react to. Network congestion, an
            unfunded vault or monitor, or an outage on any of the three networks can delay or stop a protection action.
          </p>
        </Passage>

        <section className="mx-auto max-w-6xl px-5 pb-24 pt-8 md:px-8">
          <ButtonLink href="/app" variant="ink">
            Open Sentra
          </ButtonLink>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
