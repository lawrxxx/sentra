import Link from "next/link";
import { Wordmark } from "@/components/ui/Wordmark";

export function SiteFooter() {
  return (
    <footer className="on-ink bg-ink text-paper">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-14 md:grid-cols-[1fr_auto] md:px-8">
        <div>
          <Wordmark onInk />
          <p className="mt-4 max-w-md text-s text-sage">
            Sentra runs on public testnets. Test tokens have no value. Protection reduces exposure to risk events
            you choose; it cannot guarantee that funds are never lost.
          </p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-8 gap-y-3 text-s font-bold md:flex-col">
          <Link href="/app" className="no-underline hover:underline">Open Sentra</Link>
          <Link href="/how-it-works" className="no-underline hover:underline">How it works</Link>
          <Link href="/security" className="no-underline hover:underline">Security and transparency</Link>
          <a href="https://dev.reactive.network" className="no-underline hover:underline" target="_blank" rel="noreferrer">
            Reactive Network
          </a>
        </nav>
      </div>
    </footer>
  );
}
