import Link from "next/link";
import { ButtonLink } from "@/components/ui/Button";
import { Wordmark } from "@/components/ui/Wordmark";

export function SiteHeader() {
  return (
    <header className="mx-auto flex max-w-6xl items-center justify-between gap-6 px-5 py-5 md:px-8 md:py-6">
      <Wordmark />
      <nav aria-label="Main" className="flex items-center gap-2 md:gap-6">
        <Link href="/how-it-works" className="hidden font-bold no-underline hover:underline sm:block">
          How it works
        </Link>
        <Link href="/security" className="hidden font-bold no-underline hover:underline sm:block">
          Security
        </Link>
        <ButtonLink href="/app" className="min-h-11! px-5!">
          Open app
        </ButtonLink>
      </nav>
    </header>
  );
}
