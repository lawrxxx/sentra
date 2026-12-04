import Link from "next/link";
import { ButtonLink } from "@/components/ui/Button";
import { Wordmark } from "@/components/ui/Wordmark";

export function SiteHeader() {
  return (
    <header className="mx-auto flex max-w-6xl items-center justify-between gap-6 px-5 py-4 md:px-8 md:py-6">
      <Wordmark />
      <nav aria-label="Main" className="flex items-center gap-1 md:gap-2">
        <Link href="/how-it-works" className="hidden rounded-sm px-3 py-2 text-s font-bold text-muted no-underline hover:text-ink sm:block">
          How it works
        </Link>
        <Link href="/security" className="hidden rounded-sm px-3 py-2 text-s font-bold text-muted no-underline hover:text-ink sm:block">
          Security
        </Link>
        <ButtonLink href="/app" size="s" className="ml-2">
          Open app
        </ButtonLink>
      </nav>
    </header>
  );
}
