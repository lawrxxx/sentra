import Link from "next/link";
import { Wordmark } from "@/components/ui/Wordmark";

export function SiteFooter() {
  return (
    <footer className="mx-auto grid max-w-6xl gap-10 px-5 pb-14 pt-16 md:grid-cols-[1fr_auto] md:px-8 md:pt-24">
      <div>
        <Wordmark />
        <p className="mt-2 font-bold text-muted">Your money. Always guarded.</p>
        <p className="mt-5 max-w-md text-s text-muted">
          Sentra is running on test networks, so the tokens here have no real value. Protection can lower your risk, but it
          can&apos;t promise your money will never be lost.
        </p>
      </div>
      <nav aria-label="Footer" className="grid grid-cols-2 gap-x-10 gap-y-3 text-s font-bold md:grid-cols-1">
        <Link href="/app" className="text-fg no-underline hover:text-lime">Open app</Link>
        <Link href="/how-it-works" className="text-fg no-underline hover:text-lime">How it works</Link>
        <Link href="/security" className="text-fg no-underline hover:text-lime">Security</Link>
        <a href="https://dev.reactive.network" className="text-fg no-underline hover:text-lime" target="_blank" rel="noreferrer">
          Reactive Network
        </a>
      </nav>
    </footer>
  );
}
