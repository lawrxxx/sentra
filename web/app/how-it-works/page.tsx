import type { Metadata } from "next";
import { ProtectionFlow } from "@/components/app/RuleSummary";
import { SiteFooter } from "@/components/marketing/SiteFooter";
import { SiteHeader } from "@/components/marketing/SiteHeader";
import { PageIntro, Passage } from "@/components/marketing/Prose";
import { ButtonLink } from "@/components/ui/Button";

export const metadata: Metadata = { title: "How it works" };

const steps = [
  { title: "Connect your wallet", body: "So Sentra knows which money is yours. It will never ask for your recovery phrase." },
  { title: "Add money to Sentra", body: "Move some tokens into your Sentra vault. You can take them out again anytime." },
  { title: "Choose what to watch for", body: "Pick a protocol and the kind of trouble you care about." },
  { title: "Decide what should happen", body: "How much to move, and where it should go if something goes wrong." },
  { title: "Turn it on", body: "Read it back, approve it in your wallet, and you're done." },
];

export default function HowItWorks() {
  return (
    <>
      <SiteHeader />
      <main>
        <PageIntro title="How Sentra works">
          <p>You tell Sentra what to look out for. If it happens, Sentra moves your money where you asked. That&apos;s it.</p>
        </PageIntro>

        <section className="mx-auto max-w-6xl px-5 pb-10 md:px-8 md:pb-14">
          <h2 className="display text-l">Getting set up</h2>
          <ol className="mt-6 grid gap-1.5 sm:grid-cols-2 lg:grid-cols-5">
            {steps.map((s, i) => (
              <li key={s.title} className="rounded-md bg-card px-5 py-5">
                <span aria-hidden className="tabular text-s font-bold text-forest">
                  Step {i + 1}
                </span>
                <h3 className="mt-2 font-bold">{s.title}</h3>
                <p className="mt-1 text-s text-muted">{s.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <Passage title="Your protection, in four parts">
          <p>Every protection answers the same four questions. What you read is exactly what Sentra will do. No hidden settings.</p>
          <ProtectionFlow
            stacked
            parts={{ protocol: "Harbor Lend", trigger: "goes into emergency mode or pauses withdrawals", share: "all", token: "tUSD", destination: "Your safe balance" }}
          />
        </Passage>

        <Passage title="What happens when something goes wrong">
          <ol className="grid gap-5">
            {[
              ["The protocol raises a warning.", "For example, it pauses withdrawals. This warning is public, so anyone can see it."],
              ["Sentra spots it straight away.", "Sentra is always listening for warnings from the protocols it watches. Nobody needs to be awake for it to work."],
              ["Sentra asks your vault to act.", "It checks which protections apply, and sends your vault a request."],
              [
                "Your vault double-checks, then moves your money.",
                "It makes sure the request really came from Sentra and hasn't been handled before. Then it moves the amount you chose to the place you chose.",
              ],
            ].map(([title, body], i) => (
              <li key={title} className="grid grid-cols-[2rem_1fr] gap-3">
                <span aria-hidden className="flex h-8 w-8 items-center justify-center rounded-full bg-sand text-s font-bold">
                  {i + 1}
                </span>
                <div>
                  <p className="font-bold">{title}</p>
                  <p className="mt-0.5 text-muted">{body}</p>
                </div>
              </li>
            ))}
          </ol>
          <p className="text-muted">You can follow every step in the app, and check each one yourself on a public block explorer if you like.</p>
        </Passage>

        <Passage title="Why it doesn't need a server">
          <p>
            The warning happens on one blockchain, and your money is kept on another. Usually, something has to sit in the middle watching, and that&apos;s a server
            someone has to keep running.
          </p>
          <p>
            Sentra uses Reactive Network instead: a blockchain built for reacting to events on other blockchains. Sentra&apos;s watcher is a public program that lives
            there, so the watching never depends on our servers staying up.
          </p>
        </Passage>

        <Passage title="Where everything happens">
          <dl className="grid gap-4">
            {[
              ["Unichain Sepolia", "Where the test protocols live, and where problems are spotted."],
              ["Reactive Lasna", "Where Sentra keeps watch and decides what to do."],
              ["Base Sepolia", "Where your money is kept, and where it's moved when protection steps in."],
            ].map(([name, role]) => (
              <div key={name}>
                <dt className="font-bold">{name}</dt>
                <dd className="text-muted">{role}</dd>
              </div>
            ))}
          </dl>
          <p className="text-muted">
            These are public test networks. The protocols Sentra watches here are pretend ones you can cause trouble for yourself, so you can see protection work from
            start to finish.
          </p>
        </Passage>

        <section className="mx-auto flex max-w-6xl flex-col gap-2 px-5 py-10 sm:flex-row md:px-8 md:py-14">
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
