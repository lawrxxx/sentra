import Link from "next/link";
import { Wordmark } from "@/components/ui/Wordmark";

export function SiteFooter() {
  return (
    <footer className="mx-auto grid max-w-6xl gap-8 px-5 pb-12 pt-16 md:grid-cols-[1fr_auto] md:px-8 md:pt-24">
      <div>
        <Wordmark />
        <p className="mt-3 max-w-md text-s text-muted">
          Sentra is running on test networks, so the tokens here have no real value. Protection can lower your risk, but it
          can&apos;t promise your money will never be lost.
        </p>
      </div>
      <nav aria-label="Footer" className="grid grid-cols-2 gap-x-10 gap-y-2 text-s font-bold md:grid-cols-1">
        <Link href="/app" className="no-underline hover:underline">Open app</Link>
        <Link href="/how-it-works" className="no-underline hover:underline">How it works</Link>
        <Link href="/security" className="no-underline hover:underline">Security</Link>
        <a href="https://dev.reactive.network" className="no-underline hover:underline" target="_blank" rel="noreferrer">
          Reactive Network
        </a>
      </nav>
    </footer>
  );
}
