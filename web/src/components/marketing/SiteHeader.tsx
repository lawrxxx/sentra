import Link from "next/link";
import { ButtonLink } from "@/components/ui/Button";
import { Wordmark } from "@/components/ui/Wordmark";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-30 bg-night/85 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-6 px-5 py-4 md:px-8">
        <Wordmark />
        <nav aria-label="Main" className="flex items-center gap-1 md:gap-2">
          <Link href="/how-it-works" className="hidden min-h-10 items-center rounded-sm px-3 text-s font-bold text-muted no-underline hover:text-fg sm:flex">
            How it works
          </Link>
          <Link href="/security" className="hidden min-h-10 items-center rounded-sm px-3 text-s font-bold text-muted no-underline hover:text-fg sm:flex">
            Security
          </Link>
          <ButtonLink href="/app" size="s" className="ml-2">
            Open app
          </ButtonLink>
        </nav>
      </div>
    </header>
  );
}
