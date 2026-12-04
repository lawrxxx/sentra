import { Check, X } from "lucide-react";
import type { Metadata } from "next";
import { SiteFooter } from "@/components/marketing/SiteFooter";
import { SiteHeader } from "@/components/marketing/SiteHeader";
import { PageIntro, Passage } from "@/components/marketing/Prose";
import { ButtonLink } from "@/components/ui/Button";

export const metadata: Metadata = { title: "Security" };

const can = [
  "Move money from your main balance to your safe balance, your wallet, or an address you typed in.",
  "Act only when a request comes from Sentra's own watcher, through Reactive Network.",
];

const cannot = [
  "Send your money anywhere you didn't choose, including to us.",
  "Stop you from taking your money out.",
  "Act on the same problem twice.",
  "Stop a hack, or bring back money that has already left a protocol.",
];

export default function Security() {
  return (
    <>
      <SiteHeader />
      <main>
        <PageIntro title="Your money, your rules.">
          <p>Protection is only worth having if you know exactly what it can and can&apos;t do. Here&apos;s all of it, without the fine print.</p>
        </PageIntro>

        <section className="bg-mint">
          <div className="mx-auto grid max-w-6xl gap-12 px-5 py-16 md:grid-cols-2 md:gap-16 md:px-8 md:py-24">
            <div>
              <h2 className="text-l font-bold">What Sentra can do</h2>
              <ul className="mt-6 grid gap-4">
                {can.map((t) => (
                  <li key={t} className="grid grid-cols-[auto_1fr] gap-3">
                    <span aria-hidden className="flex h-7 w-7 items-center justify-center rounded-full bg-forest text-ivory">
                      <Check size={16} strokeWidth={3} />
                    </span>
                    {t}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h2 className="text-l font-bold">What Sentra can&apos;t do</h2>
              <ul className="mt-6 grid gap-4">
                {cannot.map((t) => (
                  <li key={t} className="grid grid-cols-[auto_1fr] gap-3">
                    <span aria-hidden className="flex h-7 w-7 items-center justify-center rounded-full bg-ivory">
                      <X size={16} strokeWidth={3} />
                    </span>
                    {t}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <Passage title="What you're agreeing to">
          <p>
            When you add money, you give Sentra permission to take that exact amount from your wallet, and nothing more.
          </p>
          <p>
            When you turn on protection, you allow one thing: if the problem you picked happens, your vault may move up
            to the amount you chose to the place you chose. You can change or turn off protection whenever you like.
          </p>
          <p className="font-bold">You never share your recovery phrase or private key. Sentra will never ask for either.</p>
        </Passage>

        <Passage title="How your money is kept" tone="mint">
          <p>
            Your money is held by the Sentra vault, a public program on Base Sepolia. It keeps two balances for you: your
            main balance, which your protection covers, and your safe balance, where protection moves money to. Both
            are yours, and you can move between them or take money out at any time.
          </p>
          <p>For now, Sentra uses two free test tokens, tUSD and tETH. They have no value and can&apos;t be swapped for real money.</p>
        </Passage>

        <Passage title="Spotted isn't the same as moved" id="detected-vs-done">
          <p>
            Protection travels across three networks, so Sentra shows you each step separately: when it spotted the
            problem, when it asked your vault to act, when your vault got the request, and when your money actually
            moved.
          </p>
          <p>We only say your money has moved once your vault has done it. Every move also records how many seconds it took.</p>
        </Passage>

        <Passage title="When things don't go to plan" tone="mint">
          <p>
            Your vault turns down any request that arrives more than an hour after the problem started, because acting
            late on old news can do more harm than good. If that happens, or a transfer doesn&apos;t go through, your
            money stays in your main balance and you&apos;ll see why.
          </p>
          <p>You&apos;ll also get a one-tap way to move that money to your safe balance yourself.</p>
        </Passage>

        <Passage title="Worth knowing">
          <p>
            Sentra is test software and hasn&apos;t been audited yet. It reacts to warnings a protocol publishes about
            itself, so if a protocol never raises a warning, Sentra has nothing to react to. Busy or unavailable
            networks can also slow protection down or stop it.
          </p>
        </Passage>

        <section className="mx-auto max-w-6xl px-5 py-16 md:px-8 md:py-24">
          <ButtonLink href="/app">Open the app</ButtonLink>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
