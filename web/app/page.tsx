import { CircleAlert, KeyRound, Route, ShieldCheck, Undo2 } from "lucide-react";
import { ProductPreview } from "@/components/marketing/ProductPreview";
import { SiteFooter } from "@/components/marketing/SiteFooter";
import { SiteHeader } from "@/components/marketing/SiteHeader";
import { ProtectionFlow } from "@/components/app/RuleSummary";
import { ButtonLink } from "@/components/ui/Button";
import { StatusIcon, type Tone } from "@/components/ui/Status";

const promises = [
  { icon: Undo2, title: "Your funds stay yours.", body: "Your money is never locked. Withdraw whenever you like, no questions asked." },
  { icon: Route, title: "You choose where funds can move.", body: "Your safe balance, your wallet, or an address you typed in yourself. Nowhere else, and never to us." },
  { icon: KeyRound, title: "Sentra never asks for your wallet keys.", body: "Sentra doesn't need your recovery phrase or private key, and will never ask for them." },
  {
    icon: ShieldCheck,
    title: "Only authorised protection actions can run.",
    body: "Your vault checks every request really comes from Sentra, and ignores anything it has already handled.",
  },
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

const steps = [
  { title: "Choose what matters.", body: "Pick a protocol and the warnings you care about: emergency mode, paused withdrawals or a possible hack." },
  { title: "Sentra watches around the clock.", body: "No apps to keep open, no alerts to catch. Sentra keeps watching while you get on with your day." },
  { title: "Your money moves when your rule is triggered.", body: "If your warning appears, your vault moves your money to the place you chose, and shows you every step." },
];

const example: { tone: Tone; title: string; body: string; time: string }[] = [
  { tone: "triggered", title: "Problem detected", body: "Harbor Lend paused withdrawals.", time: "14:02:07" },
  { tone: "triggered", title: "Protection triggered", body: "Your vault checked the request came from Sentra.", time: "14:02:07" },
  { tone: "done", title: "Funds moved", body: "900.00 tUSD is now in your safe balance.", time: "14:02:09" },
];

export default function Home() {
  return (
    <>
      <SiteHeader />
      <main>
        {/* Hero */}
        <section className="mx-auto grid max-w-6xl gap-14 px-5 pb-20 pt-10 md:px-8 md:pb-28 md:pt-16 lg:grid-cols-[minmax(0,11fr)_minmax(0,9fr)] lg:items-center lg:gap-16">
          <div>
            <p className="flex items-center gap-2 text-s font-bold text-lime">
              <ShieldCheck size={16} aria-hidden /> DeFi protection for everyday people
            </p>
            <h1 className="display mt-5 text-[clamp(3rem,8vw,5.5rem)] leading-[0.95]">
              Your money.
              <br />
              <span className="text-lime">Always guarded.</span>
            </h1>
            <p className="mt-7 max-w-lg text-l text-muted">
              Sentra watches over your DeFi funds and helps protect them when something goes wrong.
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <ButtonLink href="/app/protect">Protect my funds</ButtonLink>
              <ButtonLink href="#how-it-works" variant="secondary">
                See how it works
              </ButtonLink>
            </div>
            <p className="mt-6 text-s text-muted">Free to try. Runs on test networks, so no real money is needed.</p>
          </div>
          <ProductPreview />
        </section>

        {/* The idea */}
        <section className="bg-navy">
          <div className="mx-auto max-w-6xl px-5 py-16 md:px-8 md:py-24">
            <p className="text-s font-bold text-lime">The idea</p>
            <h2 className="display mt-3 max-w-3xl text-xl">Define your exit before you need it.</h2>
            <p className="mt-5 max-w-2xl text-muted">
              Write one rule in plain words. Tell Sentra which protocol to watch, what kind of trouble matters to you, how much to move
              and where it should go. That&apos;s the whole setup.
            </p>
            <div className="mt-10 rounded-md bg-night p-2 sm:p-3">
              <ProtectionFlow parts={{ protocol: "Meridian Swap", trigger: "reports a possible hack", share: "half", token: "tETH", destination: "Back to your wallet" }} />
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="mx-auto max-w-6xl scroll-mt-8 px-5 py-16 md:px-8 md:py-24">
          <div className="grid gap-12 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-16">
            <div>
              <p className="text-s font-bold text-lime">How it works</p>
              <h2 className="display mt-3 text-xl">Set it up once. Sentra takes it from there.</h2>
            </div>
            <ol className="grid gap-10">
              {steps.map(({ title, body }, i) => (
                <li key={title} className="grid grid-cols-[3.5rem_1fr] gap-5 sm:grid-cols-[4.5rem_1fr]">
                  <span aria-hidden className="display tabular text-xl leading-none text-lime">
                    {i + 1}
                  </span>
                  <div>
                    <h3 className="display text-l">{title}</h3>
                    <p className="mt-2 max-w-lg text-muted">{body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* When something goes wrong */}
        <section className="mx-auto grid max-w-6xl gap-10 px-5 py-16 md:px-8 md:py-24 lg:grid-cols-2 lg:items-center lg:gap-16">
          <div>
            <p className="text-s font-bold text-amber">When something goes wrong</p>
            <h2 className="display mt-3 text-xl">You don&apos;t have to be the first to notice.</h2>
            <p className="mt-5 max-w-md text-muted">
              When a protocol gets into trouble, people rush for the exit. In live tests on test networks, Sentra moved funds within 1 to 2 seconds
              of the warning, and it shows you exactly what happened, step by step.
            </p>
            <p className="mt-5 max-w-md font-bold">We only say your money has moved once it really has.</p>
          </div>
          <figure className="rounded-md bg-navy px-5 py-6 sm:px-7 sm:py-7">
            <figcaption className="eyebrow">An example of what you&apos;ll see</figcaption>
            <ol className="mt-5 grid gap-5">
              {example.map((s) => (
                <li key={s.title} className="grid grid-cols-[auto_1fr_auto] gap-3.5">
                  <span className="mt-0.5">
                    <StatusIcon tone={s.tone} />
                  </span>
                  <div>
                    <p className={`font-bold ${s.tone === "done" ? "text-green" : ""}`}>{s.title}</p>
                    <p className="text-s text-muted">{s.body}</p>
                  </div>
                  <span className="tabular text-s text-muted">{s.time}</span>
                </li>
              ))}
            </ol>
          </figure>
        </section>

        {/* Security */}
        <section className="bg-navy">
          <div className="mx-auto grid max-w-6xl gap-12 px-5 py-16 md:px-8 md:py-24 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-16">
            <div>
              <p className="text-s font-bold text-lime">Security</p>
              <h2 className="display mt-3 text-xl">Your money stays yours.</h2>
              <p className="mt-5 max-w-sm text-muted">Sentra is built so that the only thing it can ever do is the one thing you asked it to.</p>
              <div className="mt-8">
                <ButtonLink href="/security" variant="secondary">
                  How Sentra keeps your money safe
                </ButtonLink>
              </div>
            </div>
            <div>
              <ul className="grid gap-x-10 gap-y-9 sm:grid-cols-2">
                {promises.map(({ icon: Icon, title, body }) => (
                  <li key={title}>
                    <span aria-hidden className="flex h-11 w-11 items-center justify-center rounded-sm bg-slate text-lime">
                      <Icon size={21} />
                    </span>
                    <p className="mt-4 font-bold">{title}</p>
                    <p className="mt-1 text-s text-muted">{body}</p>
                  </li>
                ))}
              </ul>
              <p role="note" className="mt-10 flex items-start gap-3 rounded-sm bg-amberwash px-4 py-4 text-s sm:px-5">
                <CircleAlert size={18} aria-hidden className="mt-0.5 shrink-0 text-amber" />
                <span>
                  <span className="font-bold text-amber">Protection reduces risk. It can&apos;t guarantee recovery.</span>{" "}
                  <span className="text-muted">Sentra can&apos;t prevent every loss, stop a hack, or bring back money that&apos;s already gone.</span>
                </span>
              </p>
            </div>
          </div>
        </section>

        {/* Questions */}
        <section className="mx-auto grid max-w-6xl gap-8 px-5 py-16 md:px-8 md:py-24 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-16">
          <div>
            <p className="text-s font-bold text-lime">Questions</p>
            <h2 className="display mt-3 text-xl">Good questions.</h2>
          </div>
          <div className="grid gap-2">
            {questions.map(({ q, a }) => (
              <details key={q} className="group rounded-sm bg-navy open:bg-slate">
                <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 font-bold [&::-webkit-details-marker]:hidden">
                  {q}
                  <span
                    aria-hidden
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-night text-l leading-none text-lime group-open:rotate-45"
                  >
                    +
                  </span>
                </summary>
                <p className="max-w-xl px-5 pb-5 text-muted">{a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Final call */}
        <section className="mx-auto max-w-6xl px-5 py-8 md:px-8">
          <div className="on-lime relative overflow-hidden rounded-md bg-lime px-6 py-12 text-night md:px-14 md:py-16">
            <svg aria-hidden viewBox="0 0 28 28" className="absolute -bottom-24 -right-10 h-80 w-80 md:-bottom-32 md:h-[26rem] md:w-[26rem]">
              <path d="M8.5 8v6.5a5.5 5.5 0 0 0 11 0V8" fill="none" strokeWidth="2.2" strokeLinecap="round" className="stroke-night/10" />
            </svg>
            <div className="relative">
              <h2 className="display max-w-2xl text-xl">Don&apos;t wait for something to go wrong.</h2>
              <p className="mt-4 max-w-md text-l">Set your protection rules before you need them.</p>
              <a
                href="/app/protect"
                className="mt-8 inline-flex min-h-12 items-center justify-center rounded-sm bg-night px-6 font-bold text-fg no-underline hover:bg-navy active:translate-y-px"
              >
                Protect my funds
              </a>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
