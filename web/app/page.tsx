import { Clock, Eye, KeyRound, Route, ShieldCheck, Undo2 } from "lucide-react";
import { ProductPreview } from "@/components/marketing/ProductPreview";
import { SiteFooter } from "@/components/marketing/SiteFooter";
import { SiteHeader } from "@/components/marketing/SiteHeader";
import { StatusIcon } from "@/components/app/States";
import { ButtonLink } from "@/components/ui/Button";
import { RuleSentence } from "@/components/ui/RuleSentence";

const promises = [
  { icon: Undo2, title: "Take it out anytime.", body: "Your money is never locked. Withdraw whenever you like, no questions asked." },
  { icon: Route, title: "It only goes where you say.", body: "Your safe balance, your wallet, or an address you typed in yourself. Nowhere else, and never to us." },
  { icon: KeyRound, title: "We'll never ask for your keys.", body: "Sentra doesn't need your recovery phrase or private key, and will never ask for them." },
  { icon: ShieldCheck, title: "Only Sentra can trigger it.", body: "Your vault checks every request really comes from Sentra, and ignores anything it has already handled." },
];

const questions = [
  {
    q: "Do I need to keep an eye on things myself?",
    a: "No. Once your protection is on, Sentra keeps watching even when your phone is off and you're asleep.",
  },
  {
    q: "Can Sentra take my money?",
    a: "No. Sentra can only move your money to the place you chose when you set up protection. It can't send it anywhere else, including to us.",
  },
  {
    q: "Does it guarantee my money is safe?",
    a: "No, and we'd be wary of anyone who says otherwise. Sentra reacts to warnings a protocol publishes. It can move your money quickly, but it can't stop a hack or bring back money that's already gone.",
  },
  {
    q: "Is this real money?",
    a: "Not yet. Sentra is running on test networks with free test tokens, so you can try everything without any risk.",
  },
];

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main>
        {/* Hero */}
        <section className="mx-auto grid max-w-6xl gap-14 px-5 pb-24 pt-6 md:grid-cols-[minmax(0,11fr)_minmax(0,10fr)] md:items-center md:gap-12 md:px-8 md:pb-32 md:pt-14">
          <div>
            <h1 className="text-xl font-bold">Feel better about your money.</h1>
            <p className="mt-6 max-w-lg text-l">
              Sentra watches over your DeFi funds and helps protect them when something goes wrong.
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <ButtonLink href="/app/protect">Protect my funds</ButtonLink>
              <ButtonLink href="/how-it-works" variant="secondary">
                See how it works
              </ButtonLink>
            </div>
            <p className="mt-6 text-s text-stone">Free to try. Runs on test networks, so no real money is needed.</p>
          </div>
          <ProductPreview />
        </section>

        {/* Set it up once */}
        <section className="mx-auto max-w-6xl px-5 py-16 md:px-8 md:py-24">
          <div className="grid gap-12 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:gap-16">
            <div>
              <h2 className="text-l font-bold">Set it up once. Sentra keeps an eye on things.</h2>
              <p className="mt-4 max-w-md">
                Tell Sentra which protocol to watch, what kind of trouble matters to you, and where your money should go.
                That&apos;s the whole setup.
              </p>
            </div>
            <div className="rounded-lg bg-mint p-6 md:p-10">
              <RuleSentence protocol="Meridian Swap" trigger="reports a possible hack" share="half" token="tETH" destination="your wallet" />
              <p className="mt-6 text-s text-stone">Every protection reads like this, so you always know what you&apos;ve agreed to.</p>
            </div>
          </div>
          <ol className="mt-16 grid gap-10 md:mt-20 md:grid-cols-3 md:gap-12">
            {[
              { icon: Eye, title: "You choose what matters", body: "Emergency mode, paused withdrawals or a possible hack. Pick the warnings you care about." },
              { icon: Clock, title: "Sentra watches around the clock", body: "No apps to keep open. Sentra keeps watching while you get on with your day." },
              { icon: ShieldCheck, title: "Your money moves when it counts", body: "If a warning appears, Sentra steps in and moves your money where you asked." },
            ].map(({ icon: Icon, title, body }) => (
              <li key={title}>
                <span aria-hidden className="flex h-12 w-12 items-center justify-center rounded-md bg-fern">
                  <Icon size={24} />
                </span>
                <h3 className="mt-5 font-bold">{title}</h3>
                <p className="mt-1">{body}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* When something goes wrong */}
        <section className="bg-mint">
          <div className="mx-auto grid max-w-6xl gap-12 px-5 py-20 md:grid-cols-2 md:items-center md:gap-16 md:px-8 md:py-28">
            <div>
              <h2 className="text-l font-bold">When something goes wrong, you don&apos;t have to be the first to notice.</h2>
              <p className="mt-4 max-w-md">
                When a protocol gets into trouble, people rush for the exit. Sentra reacts the moment the warning appears,
                and tells you exactly what happened, step by step.
              </p>
              <p className="mt-4 max-w-md text-stone">
                We only say your money has moved once it really has.
              </p>
            </div>
            <figure className="rounded-lg bg-ivory p-6 md:p-8">
              <figcaption className="text-s font-bold text-stone">An example of what you&apos;ll see</figcaption>
              <ol className="mt-5 grid gap-5">
                {[
                  { tone: "working" as const, title: "Sentra spotted a problem", body: "Harbor Lend paused withdrawals." },
                  { tone: "working" as const, title: "Sentra asked your vault to act", body: "Your vault checked the request came from Sentra." },
                  { tone: "good" as const, title: "Your funds were moved successfully", body: "1,250.00 tUSD is now in your safe balance." },
                ].map((s) => (
                  <li key={s.title} className="grid grid-cols-[auto_1fr] gap-3">
                    <StatusIcon tone={s.tone} />
                    <div>
                      <p className="font-bold">{s.title}</p>
                      <p className="text-s">{s.body}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </figure>
          </div>
        </section>

        {/* Promises */}
        <section className="mx-auto max-w-6xl px-5 py-20 md:px-8 md:py-28">
          <h2 className="max-w-xl text-l font-bold">Your money stays yours.</h2>
          <ul className="mt-12 grid gap-10 sm:grid-cols-2 md:gap-x-16 md:gap-y-12">
            {promises.map(({ icon: Icon, title, body }) => (
              <li key={title} className="grid grid-cols-[auto_1fr] gap-4">
                <span aria-hidden className="flex h-11 w-11 items-center justify-center rounded-full bg-mint">
                  <Icon size={20} />
                </span>
                <div>
                  <p className="font-bold">{title}</p>
                  <p className="mt-1">{body}</p>
                </div>
              </li>
            ))}
          </ul>
          <div className="mt-12">
            <ButtonLink href="/security" variant="quiet">
              How Sentra keeps your money safe
            </ButtonLink>
          </div>
        </section>

        {/* Questions */}
        <section className="mx-auto max-w-6xl px-5 pb-20 md:px-8 md:pb-28">
          <div className="grid gap-8 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:gap-16">
            <h2 className="text-l font-bold">Good questions</h2>
            <div className="grid gap-2">
              {questions.map(({ q, a }) => (
                <details key={q} className="group rounded-md bg-mint px-5 py-4 open:bg-fern">
                  <summary className="cursor-pointer list-none font-bold">
                    <span className="flex items-center justify-between gap-4">
                      {q}
                      <span aria-hidden className="text-l leading-none group-open:hidden">+</span>
                      <span aria-hidden className="hidden text-l leading-none group-open:inline">&minus;</span>
                    </span>
                  </summary>
                  <p className="mt-3">{a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* Final call */}
        <section className="on-forest bg-forest text-ivory">
          <div className="mx-auto flex max-w-6xl flex-col gap-8 px-5 py-20 md:flex-row md:items-end md:justify-between md:px-8 md:py-24">
            <div>
              <h2 className="text-xl font-bold">Let&apos;s get your funds protected.</h2>
              <p className="mt-4 max-w-md">It takes about a minute, and you can try it all with free test tokens.</p>
            </div>
            <ButtonLink href="/app/protect" variant="light" className="shrink-0">
              Protect my funds
            </ButtonLink>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
