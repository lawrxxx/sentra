import type { Metadata } from "next";
import { SiteFooter } from "@/components/marketing/SiteFooter";
import { SiteHeader } from "@/components/marketing/SiteHeader";
import { PageIntro, Passage } from "@/components/marketing/Prose";
import { ButtonLink } from "@/components/ui/Button";
import { RuleSentence } from "@/components/ui/RuleSentence";

export const metadata: Metadata = { title: "How it works" };

const steps = [
  { title: "Connect your wallet", body: "So Sentra knows which money is yours. It will never ask for your recovery phrase." },
  { title: "Add money to Sentra", body: "Move some tokens into your Sentra vault. You can take them out again anytime." },
  { title: "Choose what to watch for", body: "Pick a protocol and the kind of trouble you care about." },
  { title: "Decide what should happen", body: "How much to move, and where it should go if something goes wrong." },
  { title: "Turn it on", body: "Read it back as one sentence, approve it in your wallet, and you're done." },
];

export default function HowItWorks() {
  return (
    <>
      <SiteHeader />
      <main>
        <PageIntro title="How Sentra works">
          <p>You tell Sentra what to look out for. If it happens, Sentra moves your money where you asked. That&apos;s it.</p>
        </PageIntro>

        <section className="bg-mint">
          <div className="mx-auto max-w-6xl px-5 py-16 md:px-8 md:py-24">
            <h2 className="text-l font-bold">Getting set up</h2>
            <ol className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-5 lg:gap-6">
              {steps.map((s, i) => (
                <li key={s.title}>
                  <span aria-hidden className="flex h-10 w-10 items-center justify-center rounded-full bg-fern font-bold">
                    {i + 1}
                  </span>
                  <h3 className="mt-4 font-bold">{s.title}</h3>
                  <p className="mt-1">{s.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-16 md:px-8 md:py-24">
          <div className="grid gap-10 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:gap-16">
            <div>
              <h2 className="text-l font-bold">Your protection, in plain words</h2>
              <p className="mt-4">
                Every protection reads as a single sentence. What you read is exactly what Sentra will do. No hidden
                settings.
              </p>
            </div>
            <div className="rounded-lg bg-fern p-6 md:p-10">
              <RuleSentence on="fern" protocol="Harbor Lend" trigger="goes into emergency mode or pauses withdrawals" share="all" token="tUSD" destination="your safe balance" />
            </div>
          </div>
        </section>

        <Passage title="What happens when something goes wrong" tone="mint">
          <ol className="grid gap-5">
            {[
              ["The protocol raises a warning.", "For example, it pauses withdrawals. This warning is public, so anyone can see it."],
              ["Sentra spots it straight away.", "Sentra is always listening for warnings from the protocols it watches. Nobody needs to be awake for it to work."],
              ["Sentra asks your vault to act.", "It checks which protections apply, and sends your vault a request."],
              ["Your vault double-checks, then moves your money.", "It makes sure the request really came from Sentra and hasn't been handled before. Then it moves the amount you chose to the place you chose."],
            ].map(([title, body], i) => (
              <li key={title} className="grid grid-cols-[auto_1fr] gap-4">
                <span aria-hidden className="flex h-9 w-9 items-center justify-center rounded-full bg-ivory font-bold">
                  {i + 1}
                </span>
                <div>
                  <p className="font-bold">{title}</p>
                  <p className="mt-0.5">{body}</p>
                </div>
              </li>
            ))}
          </ol>
          <p>You can follow every step in the app, and check each one yourself on a public block explorer if you like.</p>
        </Passage>

        <Passage title="Why it doesn't need a server">
          <p>
            The warning happens on one blockchain, and your money is kept on another. Usually, something has to sit in
            the middle watching, and that&apos;s a server someone has to keep running.
          </p>
          <p>
            Sentra uses Reactive Network instead: a blockchain built for reacting to events on other blockchains.
            Sentra&apos;s watcher is a public program that lives there, so the watching never depends on our servers
            staying up.
          </p>
        </Passage>

        <Passage title="Where everything happens" tone="mint">
          <dl className="grid gap-4">
            {[
              ["Unichain Sepolia", "Where the test protocols live, and where problems are spotted."],
              ["Reactive Lasna", "Where Sentra keeps watch and decides what to do."],
              ["Base Sepolia", "Where your money is kept, and where it's moved when protection steps in."],
            ].map(([name, role]) => (
              <div key={name}>
                <dt className="font-bold">{name}</dt>
                <dd>{role}</dd>
              </div>
            ))}
          </dl>
          <p className="text-stone">
            These are public test networks. The protocols Sentra watches here are pretend ones you can cause trouble
            for yourself, so you can see protection work from start to finish.
          </p>
        </Passage>

        <section className="mx-auto flex max-w-6xl flex-col gap-3 px-5 py-16 sm:flex-row md:px-8 md:py-24">
          <ButtonLink href="/app/protect">Protect my funds</ButtonLink>
          <ButtonLink href="/app/testnet" variant="secondary">
            Try it with test tokens
          </ButtonLink>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
