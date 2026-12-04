import { SiteFooter } from "@/components/marketing/SiteFooter";
import { SiteHeader } from "@/components/marketing/SiteHeader";
import { ProductPreview } from "@/components/marketing/ProductPreview";
import { ButtonLink } from "@/components/ui/Button";
import { RuleSentence } from "@/components/ui/RuleSentence";

const flow = [
  {
    where: "Unichain Sepolia",
    title: "A protocol signals risk",
    body: "The protocol you chose enters emergency mode, pauses withdrawals or reports an exploit. It records this on-chain.",
  },
  {
    where: "Reactive Network",
    title: "Sentra notices",
    body: "Sentra's monitor is subscribed to that exact signal. The network hands it the event without anyone needing to be awake.",
  },
  {
    where: "Reactive Network",
    title: "Your rule is checked",
    body: "The monitor matches the event against the rules people have armed, ignores anything it has seen before, and requests your protection action.",
  },
  {
    where: "Base Sepolia",
    title: "Your funds move",
    body: "Your vault verifies the request really came from Sentra, then moves the amount you chose to the place you chose.",
  },
];

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main>
        {/* Hero */}
        <section className="mx-auto max-w-6xl px-5 pb-20 pt-10 md:px-8 md:pb-28 md:pt-16">
          <h1 className="text-xl font-bold tracking-tight">
            your money.
            <br />
            always guarded.
          </h1>
          <div className="mt-10 grid gap-10 md:mt-14 md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:gap-16">
            <div>
              <p className="max-w-md text-l">
                Set your protection rules once. Sentra watches for risk and acts when it matters.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <ButtonLink href="/app/protect" variant="guard">
                  Protect your funds
                </ButtonLink>
                <ButtonLink href="/how-it-works" variant="paper" className="bg-mist! hover:bg-sage!">
                  See how it works
                </ButtonLink>
              </div>
              <p className="mt-6 text-s text-ash">Live on testnets. Test tokens only.</p>
            </div>
            <div className="bg-mist p-6 md:p-8">
              <p className="text-s font-bold">A Sentra rule, in full</p>
              <div className="mt-4">
                <RuleSentence
                  protocol="Harbor Lend"
                  trigger="enters emergency mode"
                  share="all"
                  token="tUSD"
                  destination="your safe balance"
                />
              </div>
              <p className="mt-6 text-s text-ash">
                That sentence is the whole setup. Sentra turns it into an on-chain rule that runs without you.
              </p>
            </div>
          </div>
        </section>

        {/* Define your exit */}
        <section className="on-ink bg-ink text-paper">
          <div className="mx-auto max-w-6xl px-5 py-20 md:px-8 md:py-28">
            <h2 className="max-w-3xl text-xl font-bold tracking-tight">define your exit before you need it.</h2>
            <p className="mt-8 max-w-2xl text-l text-sage">
              When a protocol gets into trouble, the people who leave first often lose the least. Sentra leaves for you, the
              moment the signal appears.
            </p>
            <ol className="mt-16 grid gap-12 md:grid-cols-4 md:gap-8">
              {flow.map((step, i) => (
                <li key={step.title}>
                  <span className="text-l font-bold text-sage">{i + 1}</span>
                  <p className="mt-4 text-s font-bold text-sage">{step.where}</p>
                  <h3 className="mt-1 font-bold">{step.title}</h3>
                  <p className="mt-2 text-s">{step.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Product */}
        <section className="mx-auto max-w-6xl px-5 py-20 md:px-8 md:py-28">
          <div className="grid gap-12 md:grid-cols-[minmax(0,4fr)_minmax(0,6fr)] md:gap-16">
            <div>
              <h2 className="text-l font-bold">Everything you need to know, on one screen.</h2>
              <p className="mt-4">
                How much is protected. Whether protection is on. What Sentra is watching. What happened, step by
                step, with a link to every transaction behind it.
              </p>
              <p className="mt-4 text-ash">
                A detected risk is shown as a detected risk. Sentra only says your funds moved once the vault confirms
                it on-chain.
              </p>
            </div>
            <ProductPreview />
          </div>
        </section>

        {/* Event-triggered protection */}
        <section className="bg-mist">
          <div className="mx-auto grid max-w-6xl gap-12 px-5 py-20 md:grid-cols-2 md:gap-16 md:px-8 md:py-28">
            <div>
              <h2 className="text-l font-bold">Protection that reacts to the event, not to you.</h2>
              <p className="mt-4">
                Most people protect their funds by watching the news and hoping they are fast enough. Bots can do it
                for you, but they run on someone&apos;s server and you have to trust them to stay online.
              </p>
            </div>
            <div className="grid gap-8 sm:grid-cols-2">
              <div>
                <p className="font-bold">Without Sentra</p>
                <p className="mt-2 text-s">
                  You hear about an emergency after it starts. You find your wallet, check the right network and sign a
                  withdrawal while everyone else does the same.
                </p>
              </div>
              <div>
                <p className="font-bold text-guard">With Sentra</p>
                <p className="mt-2 text-s">
                  Your rule is already armed on-chain. Reactive Network delivers the event to Sentra&apos;s monitor,
                  which requests your protection action automatically.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section className="mx-auto max-w-6xl px-5 py-20 md:px-8 md:py-28">
          <h2 className="text-l font-bold">Five steps. One decision.</h2>
          <ol className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-5">
            {[
              ["Connect your wallet", "So Sentra knows which funds are yours."],
              ["Choose what to protect", "Pick a balance in your vault."],
              ["Decide what to watch for", "A protocol, and the kind of trouble."],
              ["Choose what should happen", "How much moves, and where it goes."],
              ["Activate protection", "Confirm once. Sentra takes it from there."],
            ].map(([title, body], i) => (
              <li key={title}>
                <span className="text-l font-bold text-guard">{i + 1}</span>
                <p className="mt-3 font-bold">{title}</p>
                <p className="mt-1 text-s text-ash">{body}</p>
              </li>
            ))}
          </ol>
          <div className="mt-10">
            <ButtonLink href="/how-it-works" variant="quiet">
              Read how it works
            </ButtonLink>
          </div>
        </section>

        {/* Trust */}
        <section className="mx-auto max-w-6xl px-5 pb-20 md:px-8 md:pb-28">
          <div className="grid gap-12 md:grid-cols-[minmax(0,4fr)_minmax(0,6fr)] md:gap-16">
            <h2 className="text-l font-bold">What Sentra can do with your money, and what it can&apos;t.</h2>
            <ul className="grid gap-6">
              {[
                ["You can always withdraw.", "Your funds are yours. Sentra never locks them."],
                [
                  "Sentra can only move funds where you told it to.",
                  "Your safe balance, your wallet, or an address you entered yourself. Nowhere else.",
                ],
                [
                  "Only Sentra's monitor can trigger an action.",
                  "The vault checks that each request came through Reactive Network from Sentra's own contract, and refuses repeats.",
                ],
                [
                  "No protection is a guarantee.",
                  "Sentra reacts to signals a protocol publishes. It cannot stop an exploit or recover funds that are already gone.",
                ],
              ].map(([title, body]) => (
                <li key={title}>
                  <p className="font-bold">{title}</p>
                  <p className="mt-1 text-ash">{body}</p>
                </li>
              ))}
            </ul>
          </div>
          <div className="mt-10 md:ml-[calc(40%+1.6rem)]">
            <ButtonLink href="/security" variant="quiet">
              Security and transparency
            </ButtonLink>
          </div>
        </section>

        {/* Final CTA */}
        <section className="bg-guard text-paper on-ink">
          <div className="mx-auto flex max-w-6xl flex-col gap-8 px-5 py-20 md:flex-row md:items-end md:justify-between md:px-8 md:py-24">
            <h2 className="max-w-2xl text-xl font-bold tracking-tight">what do you want sentra to protect?</h2>
            <ButtonLink href="/app/protect" variant="paper">
              Protect your funds
            </ButtonLink>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
