import type { Metadata } from "next";
import { SiteFooter } from "@/components/marketing/SiteFooter";
import { SiteHeader } from "@/components/marketing/SiteHeader";
import { PageIntro, Passage } from "@/components/marketing/Prose";
import { ButtonLink } from "@/components/ui/Button";
import { RuleSentence } from "@/components/ui/RuleSentence";

export const metadata: Metadata = { title: "How it works" };

const steps = [
  {
    title: "Connect your wallet",
    body: "Sentra uses your wallet to know which funds are yours and to ask for your confirmation. It never asks for your recovery phrase or private key, and it cannot sign anything without you.",
  },
  {
    title: "Choose what to protect",
    body: "Put test tokens into your Sentra vault, then pick which balance a rule should cover. Funds in the vault are either active, meaning exposed to the protocols you watch, or safe, meaning set aside.",
  },
  {
    title: "Decide what Sentra should watch for",
    body: "Pick a protocol and the kind of trouble that matters to you: it enters emergency mode, it pauses withdrawals, or it reports a suspected exploit. You can choose more than one.",
  },
  {
    title: "Choose what should happen",
    body: "Decide how much of your active balance should move, with an optional limit, and where it should go: your safe balance in Sentra, your wallet, or another address you enter.",
  },
  {
    title: "Activate protection",
    body: "Read the whole rule as one sentence, then confirm it in your wallet. Sentra shows the rule as pending until its monitor confirms it is watching, and active after that.",
  },
];

export default function HowItWorks() {
  return (
    <>
      <SiteHeader />
      <main>
        <PageIntro title="how sentra works">
          <p>
            You write one rule. Sentra watches for the event you named and, when it happens, carries out the action
            you chose. Here is what happens at each step.
          </p>
        </PageIntro>

        <section className="bg-mist">
          <ol className="mx-auto grid max-w-6xl gap-12 px-5 py-16 md:grid-cols-5 md:gap-8 md:px-8 md:py-20">
            {steps.map((s, i) => (
              <li key={s.title}>
                <span className="text-l font-bold text-guard">{i + 1}</span>
                <h2 className="mt-3 font-bold">{s.title}</h2>
                <p className="mt-2 text-s">{s.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <Passage title="What a rule looks like">
          <RuleSentence
            protocol="Meridian Swap"
            trigger="pauses withdrawals or reports a suspected exploit"
            share="50%"
            token="tETH"
            destination="your wallet"
          />
          <p className="text-ash">
            Every rule reads as a sentence like this one. What you read is exactly what is stored on-chain.
          </p>
        </Passage>

        <Passage title="What happens when risk appears">
          <p>
            Sentra is built on Reactive Network, a network of contracts that respond to events on other blockchains.
            Sentra&apos;s monitor is one of those contracts. It is subscribed to the risk signals of the protocols
            Sentra supports, and it keeps an up-to-date list of armed rules by following your vault.
          </p>
          <p>
            When a protocol raises a signal, Reactive Network delivers it to the monitor. The monitor checks where the
            event came from, makes sure it has not handled the same event before, finds every rule that matches, and
            asks Reactive Network to deliver a protection action to your vault.
          </p>
          <p>
            Your vault accepts the action only if it arrives through Reactive Network&apos;s official delivery
            contract and was requested by Sentra&apos;s monitor. It then checks your rule again, moves the amount you
            chose and records the result on-chain.
          </p>
        </Passage>

        <Passage title="Why this needs Reactive Network">
          <p>
            The risk happens on one blockchain and your funds live on another. Something has to notice the first and
            act on the second. Without Reactive Network, that something is a server someone has to keep running.
          </p>
          <p>
            With it, the watching and deciding happen in an on-chain contract whose rules anyone can read. No Sentra
            server sits between the event and your protection.
          </p>
        </Passage>

        <Passage title="Where everything runs">
          <dl className="grid gap-4">
            {[
              ["Unichain Sepolia", "Where the event is detected. A test protocol publishes risk signals here."],
              ["Reactive Lasna", "Where Sentra watches and decides. The monitor contract runs here."],
              ["Base Sepolia", "Where your funds are kept, and where they are sent when protection acts."],
            ].map(([name, role]) => (
              <div key={name}>
                <dt className="font-bold">{name}</dt>
                <dd className="text-ash">{role}</dd>
              </div>
            ))}
          </dl>
          <p className="text-s text-ash">
            These are public test networks. The protocols Sentra watches on testnet are stand-ins that anyone can use
            to raise a test signal, so you can see protection work from start to finish.
          </p>
        </Passage>

        <section className="mx-auto max-w-6xl px-5 pb-24 pt-8 md:px-8">
          <ButtonLink href="/app/protect" variant="guard">
            Protect your funds
          </ButtonLink>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
