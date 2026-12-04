import { RuleSentence } from "@/components/ui/RuleSentence";

/**
 * A static rendering of Sentra's real dashboard components with example values.
 * It is labelled as an example everywhere it appears.
 */
export function ProductPreview() {
  return (
    <figure className="bg-paper text-ink">
      <div className="px-6 pt-6 md:px-8 md:pt-8">
        <figcaption className="text-s font-bold text-ash">Example dashboard</figcaption>
        <div className="mt-6 grid gap-8 sm:grid-cols-[auto_1fr] sm:items-end">
          <div>
            <p className="text-s">Protected</p>
            <p className="text-xl font-bold">1,250</p>
            <p className="text-s font-bold">tUSD</p>
          </div>
          <div className="sm:pb-2">
            <p className="flex items-center gap-2 font-bold text-guard">
              <span aria-hidden className="block h-2.5 w-2.5 bg-guard" /> Protection active
            </p>
            <p className="text-s text-ash">Watching 2 protocols with 2 rules</p>
          </div>
        </div>
      </div>
      <div className="mt-8 bg-mist px-6 py-6 md:px-8">
        <p className="text-s font-bold">Rule 1</p>
        <div className="mt-2">
          <RuleSentence
            size="m"
            protocol="Harbor Lend"
            trigger="enters emergency mode"
            share="all"
            token="tUSD"
            destination="your safe balance"
          />
        </div>
      </div>
      <ol className="px-6 py-6 text-s md:px-8">
        {[
          ["Withdrawal completed", "1,250.00 tUSD moved to your safe balance"],
          ["Protection action received", "Your vault accepted the action"],
          ["Protection action submitted", "Sentra's monitor requested the action"],
          ["Risk detected", "Harbor Lend entered emergency mode"],
        ].map(([title, detail], i) => (
          <li key={title} className="py-2">
            <span className={`block font-bold ${i === 0 ? "text-guard" : ""}`}>{title}</span>
            <span className="block text-ash">{detail}</span>
          </li>
        ))}
      </ol>
    </figure>
  );
}
