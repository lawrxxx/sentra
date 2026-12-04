import Link from "next/link";
import { ButtonLink } from "@/components/ui/Button";
import { Wordmark } from "@/components/ui/Wordmark";

export function SiteHeader() {
  return (
    <header className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-8 gap-y-4 px-5 py-6 md:px-8">
      <Wordmark />
      <nav aria-label="Main" className="flex flex-wrap items-center gap-x-6 gap-y-2 text-s font-bold">
        <Link href="/how-it-works" className="no-underline hover:underline">
          How it works
        </Link>
        <Link href="/security" className="no-underline hover:underline">
          Security
        </Link>
        <ButtonLink href="/app" variant="ink" className="min-h-10! px-4! text-s!">
          Open Sentra
        </ButtonLink>
      </nav>
    </header>
  );
}
