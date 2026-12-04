import { ArrowDown, Eye, Lock, Siren } from "lucide-react";
import type { ReactNode } from "react";
import { StatusText } from "@/components/ui/Status";

/**
 * The hero picture: one protection, drawn with the app's own pieces and example numbers. Money at
 * the top, the warning Sentra watches for in the middle, the safe destination at the bottom, joined
 * by a lime route. Always labelled as an example.
 */
export function ProductPreview() {
  return (
    <figure className="relative">
      <figcaption className="sr-only">An example of one Sentra protection, with test tokens</figcaption>
      {/* The brand's guard shape, large and quiet behind the panel. */}
      <svg aria-hidden viewBox="0 0 28 28" className="absolute -right-10 -top-12 hidden h-[30rem] w-[30rem] opacity-60 lg:block">
        <path d="M8.5 8v6.5a5.5 5.5 0 0 0 11 0V8" fill="none" strokeWidth="2.2" strokeLinecap="round" className="stroke-slate" />
      </svg>

      <div className="relative rounded-md bg-navy p-5 shadow-lift sm:p-7">
        <div className="flex items-center justify-between gap-3">
          <p className="font-bold">Your protection</p>
          <StatusText tone="good">Sentra is watching</StatusText>
        </div>

        <ol className="mt-6 grid">
          <Stop icon={<Lock size={17} strokeWidth={2.4} />} label="Protected balance">
            <span className="display tabular block text-xl leading-none">
              1,250.00 <span className="text-l text-muted">tUSD</span>
            </span>
          </Stop>
          <Stop icon={<Eye size={17} strokeWidth={2.4} />} label="Watching for">
            <span className="flex flex-wrap items-center gap-x-2 font-bold">
              Harbor Lend <span className="font-normal text-muted">pauses withdrawals</span>
            </span>
          </Stop>
          <Stop icon={<ArrowDown size={17} strokeWidth={2.4} />} label="Then Sentra will" last>
            <span className="block font-bold">Move your protected funds to your safe balance</span>
          </Stop>
        </ol>

        <div className="mt-2 flex items-start gap-3 rounded-sm bg-greenwash px-4 py-3.5">
          <Siren size={18} aria-hidden className="mt-0.5 shrink-0 text-green" />
          <p className="text-s">
            <span className="block font-bold text-green">When it happened in testing</span>
            <span className="text-muted">The funds were in the safe balance 1 to 2 seconds after the warning, on the networks&apos; own clocks.</span>
          </p>
        </div>
      </div>
      <p className="mt-3 text-right text-s text-subtle">Example with test tokens</p>
    </figure>
  );
}

function Stop({ icon, label, children, last = false }: { icon: ReactNode; label: string; children: ReactNode; last?: boolean }) {
  return (
    <li className="grid grid-cols-[2.25rem_1fr] gap-4">
      <span className="relative flex justify-center">
        <span aria-hidden className={`relative z-10 flex h-9 w-9 items-center justify-center rounded-full ${last ? "bg-slate text-lime" : "bg-lime text-night"}`}>
          {icon}
        </span>
        {!last && <span aria-hidden className="absolute bottom-0 top-9 w-1 rounded-full bg-lime/70" />}
      </span>
      <span className={`min-w-0 pt-1.5 ${last ? "pb-5" : "pb-7"}`}>
        <span className="block text-s text-muted">{label}</span>
        <span className="mt-1.5 block">{children}</span>
      </span>
    </li>
  );
}
