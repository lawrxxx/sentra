import { Clock, KeyRound, Route, ShieldCheck, Undo2 } from "lucide-react";
import { ProductPreview } from "@/components/marketing/ProductPreview";
import { SiteFooter } from "@/components/marketing/SiteFooter";
import { SiteHeader } from "@/components/marketing/SiteHeader";
import { ProtectionFlow } from "@/components/app/RuleSummary";
import { ButtonLink } from "@/components/ui/Button";
import { StatusIcon } from "@/components/ui/Status";

const promises = [
  { icon: Undo2, title: "Take it out anytime.", body: "Your money is never locked. Withdraw whenever you like, no questions asked." },
  { icon: Route, title: "It only goes where you say.", body: "Your safe balance, your wallet, or an address you typed in yourself. Nowhere else, and never to us." },
  { icon: KeyRound, title: "We'll never ask for your keys.", body: "Sentra doesn't need your recovery phrase or private key, and will never ask for them." },
  { icon: ShieldCheck, title: "Only Sentra can trigger it.", body: "Your vault checks every request really comes from Sentra, and ignores anything it has already handled." },
];

const questions = [
  { q: "Do I need to keep an eye on things myself?", a: "No. Once your protection is on, Sentra keeps watching even when your phone is off and you're asleep." },
  {
    q: "Can Sentra take my money?",
    a: "No. Sentra can only move your money to the place you chose when you set up protection. It can't send it anywhere else, including to us.",
  },
  {
    q: "Does it guarantee my money is safe?",
    a: "No, and we'd be wary of anyone who says otherwise. Sentra reacts to warnings a protocol publishes. It can move your money quickly, but it can't stop a hack or bring back money that's already gone.",
  },
  { q: "Is this real money?", a: "Not yet. Sentra is running on test networks with free test tokens, so you can try everything without any risk." },
];

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main>
        {/* Hero */}
        <section className="mx-auto grid max-w-6xl gap-12 px-5 pb-20 pt-8 md:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] md:items-center md:gap-14 md:px-8 md:pb-28 md:pt-16">
          <div>
            <h1 className="display text-xl">Feel better about your money.</h1>
            <p className="mt-6 max-w-md text-l text-muted">Sentra watches over your DeFi funds and helps protect them when something goes wrong.</p>
            <div className="mt-8 flex flex-col gap-2 sm:flex-row">
              <ButtonLink href="/app/protect">Protect my funds</ButtonLink>
              <ButtonLink href="/how-it-works" variant="secondary">
                See how it works
              </ButtonLink>
            </div>
            <p className="mt-5 text-s text-muted">Free to try. Runs on test networks, so no real money is needed.</p>
          </div>
          <ProductPreview />
        </section>

        {/* Set it up once */}
        <section className="mx-auto max-w-6xl px-5 py-14 md:px-8 md:py-20">
          <div className="max-w-2xl">
            <p className="eyebrow font-bold">Set it up once</p>
            <h2 className="display mt-2 text-xl">Four choices. Then Sentra keeps watch.</h2>
            <p className="mt-4 text-muted">
              Tell Sentra which protocol to watch, what kind of trouble matters to you, how much to move and where it should go. That&apos;s the whole setup.
            </p>
          </div>
          <div className="mt-10 rounded-md bg-card p-3 sm:p-4">
            <ProtectionFlow parts={{ protocol: "Meridian Swap", trigger: "reports a possible hack", share: "half", token: "tETH", destination: "Back to your wallet" }} />
          </div>
          <ul className="mt-10 grid gap-8 md:grid-cols-3">
            {[
              { title: "You choose what matters", body: "Emergency mode, paused withdrawals or a possible hack. Pick the warnings you care about." },
              { title: "Sentra watches around the clock", body: "No apps to keep open. Sentra keeps watching while you get on with your day." },
              { title: "Your money moves when it counts", body: "If a warning appears, Sentra steps in and moves your money where you asked." },
            ].map(({ title, body }) => (
              <li key={title}>
                <h3 className="font-bold">{title}</h3>
                <p className="mt-1 text-muted">{body}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* When something goes wrong */}
        <section className="mx-auto grid max-w-6xl gap-10 px-5 py-14 md:grid-cols-2 md:items-center md:gap-16 md:px-8 md:py-20">
          <div>
            <p className="eyebrow font-bold">When something goes wrong</p>
            <h2 className="display mt-2 text-xl">You don&apos;t have to be the first to notice.</h2>
            <p className="mt-4 max-w-md text-muted">
              When a protocol gets into trouble, people rush for the exit. In live tests on testnets, Sentra moved funds within 1 to 2 seconds of the warning, and it shows you exactly what happened, step by step.
            </p>
            <p className="mt-4 flex max-w-md items-start gap-2.5 font-bold">
              <Clock size={18} aria-hidden className="mt-0.5 shrink-0 text-forest" />
              We only say your money has moved once it really has.
            </p>
          </div>
          <figure className="rounded-md bg-card px-5 py-6 sm:px-7">
            <figcaption className="eyebrow">An example of what you&apos;ll see</figcaption>
            <ol className="mt-4 grid gap-4">
              {[
                { tone: "working" as const, title: "Problem detected", body: "Harbor Lend paused withdrawals.", time: "14:02:07" },
                { tone: "working" as const, title: "Protection triggered", body: "Your vault checked the request came from Sentra.", time: "14:02:07" },
                { tone: "good" as const, title: "Funds moved", body: "900.00 tUSD is now in your safe balance.", time: "14:02:09" },
              ].map((s) => (
                <li key={s.title} className="grid grid-cols-[auto_1fr_auto] gap-3">
                  <span className="mt-0.5">
                    <StatusIcon tone={s.tone} />
                  </span>
                  <div>
                    <p className="font-bold">{s.title}</p>
                    <p className="text-s text-muted">{s.body}</p>
                  </div>
                  <span className="tabular text-s text-muted">{s.time}</span>
                </li>
              ))}
            </ol>
          </figure>
        </section>

        {/* Promises */}
        <section className="mx-auto max-w-6xl px-5 py-14 md:px-8 md:py-20">
          <h2 className="display max-w-xl text-xl">Your money stays yours.</h2>
          <ul className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {promises.map(({ icon: Icon, title, body }) => (
              <li key={title}>
                <Icon size={22} aria-hidden className="text-forest" />
                <p className="mt-3 font-bold">{title}</p>
                <p className="mt-1 text-s text-muted">{body}</p>
              </li>
            ))}
          </ul>
          <div className="mt-10">
            <ButtonLink href="/security" variant="quiet">
              How Sentra keeps your money safe
            </ButtonLink>
          </div>
        </section>

        {/* Questions */}
        <section className="mx-auto grid max-w-6xl gap-6 px-5 py-14 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:gap-16 md:px-8 md:py-20">
          <h2 className="display text-xl">Good questions</h2>
          <div className="grid gap-1.5">
            {questions.map(({ q, a }) => (
              <details key={q} className="group rounded-sm bg-card px-5 py-4">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-bold">
                  {q}
                  <span aria-hidden className="text-l leading-none text-muted group-open:hidden">
                    +
                  </span>
                  <span aria-hidden className="hidden text-l leading-none text-muted group-open:inline">
                    &minus;
                  </span>
                </summary>
                <p className="mt-2 text-muted">{a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Final call */}
        <section className="mx-auto max-w-6xl px-5 py-8 md:px-8">
          <div className="on-forest flex flex-col gap-6 rounded-md bg-forest px-6 py-10 text-card md:flex-row md:items-end md:justify-between md:px-12 md:py-14">
            <div>
              <h2 className="display text-xl">Let&apos;s get your funds protected.</h2>
              <p className="mt-3 max-w-md opacity-90">It takes about a minute, and you can try it all with free test tokens.</p>
            </div>
            <a
              href="/app/protect"
              className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-sm bg-card px-5 font-bold text-ink no-underline hover:bg-leaf"
            >
              Protect my funds
            </a>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
