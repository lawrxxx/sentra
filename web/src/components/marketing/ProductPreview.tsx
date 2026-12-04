import { Check, Lock } from "lucide-react";
import { StatusText } from "@/components/ui/Status";

/**
 * A still picture of Sentra's real home screen, drawn with the app's own pieces and example
 * numbers. It's always labelled as an example.
 */
export function ProductPreview() {
  return (
    <figure className="relative pb-16 sm:pb-12">
      <figcaption className="sr-only">An example of the Sentra home screen</figcaption>
      <div className="rounded-md bg-card p-5 pb-14 sm:p-7 sm:pb-16">
        <p className="flex justify-between gap-3 text-s text-muted">
          <span>Money in Sentra</span>
          <span>Example with test tokens</span>
        </p>
        <p className="display tabular mt-1 text-xl">
          1,250.00 <span className="text-l text-muted">tUSD</span>
        </p>
        <div aria-hidden className="mt-5 flex h-2.5 gap-1">
          <span className="block h-full w-[72%] rounded-full bg-forest" />
          <span className="block h-full flex-1 rounded-full bg-leaf" />
        </div>
        <dl className="mt-3 grid grid-cols-2 gap-4 text-s">
          <div>
            <dt className="text-muted">Main balance</dt>
            <dd className="tabular font-bold">900.00 tUSD</dd>
          </div>
          <div>
            <dt className="flex items-center gap-1 text-muted">
              <Lock size={12} aria-hidden /> Safe balance
            </dt>
            <dd className="tabular font-bold">350.00 tUSD</dd>
          </div>
        </dl>
        <div className="mt-6 flex items-center justify-between gap-3 rounded-sm bg-paper px-4 py-3">
          <span className="text-s">
            <span className="block font-bold">Harbor Lend</span>
            <span className="text-muted">If it pauses withdrawals</span>
          </span>
          <StatusText tone="good">Watching</StatusText>
        </div>
      </div>
      <div className="absolute bottom-0 left-4 right-4 flex items-start gap-3 rounded-md bg-forest px-4 py-4 text-card sm:left-auto sm:right-[-1.25rem] sm:w-[21rem]">
        <span aria-hidden className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-card text-forest">
          <Check size={12} strokeWidth={3} />
        </span>
        <p className="text-s">
          <span className="block font-bold">Your funds were moved successfully</span>
          <span className="opacity-90">Harbor Lend paused withdrawals. 900.00 tUSD went to your safe balance 2 seconds after the warning.</span>
        </p>
      </div>
    </figure>
  );
}
