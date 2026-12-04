import { RuleSentence } from "@/components/ui/RuleSentence";
import { StatusIcon } from "@/components/app/States";

/**
 * A still picture of Sentra's real home screen, drawn with the app's own components and example
 * numbers. It's always labelled as an example.
 */
export function ProductPreview() {
  return (
    <figure className="relative rounded-lg bg-fern px-5 pb-28 pt-6 sm:px-8 md:pb-24">
      <figcaption className="text-s font-bold">An example of what you&apos;ll see</figcaption>
      <div className="mt-5 rounded-lg bg-ivory p-5 sm:p-7">
        <p className="text-s text-stone">Your protected money</p>
        <p className="mt-1 text-l font-bold tabular">1,250.00 tUSD</p>
        <p className="mt-5 inline-flex items-center gap-2.5 font-bold">
          <StatusIcon tone="good" /> Sentra is watching.
        </p>
        <div className="mt-5 rounded-md bg-mint p-4">
          <RuleSentence size="m" protocol="Harbor Lend" trigger="pauses withdrawals" share="all" token="tUSD" destination="your safe balance" />
        </div>
      </div>
      <div className="absolute -bottom-6 left-4 right-4 rounded-lg bg-mint p-5 sm:left-auto sm:right-[-1rem] sm:w-[22rem] md:-bottom-8">
        <p className="inline-flex items-center gap-2.5 font-bold">
          <StatusIcon tone="good" /> Your funds were moved successfully
        </p>
        <p className="mt-1.5 pl-[2.125rem] text-s">Harbor Lend paused withdrawals. 1,250.00 tUSD is now in your safe balance.</p>
      </div>
    </figure>
  );
}
