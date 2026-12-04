import Link from "next/link";

/** The Sentra wordmark: lowercase, bold, with a solid guard block standing in front of the name. */
export function Wordmark({ href = "/", onInk = false }: { href?: string; onInk?: boolean }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2 no-underline" aria-label="Sentra home">
      <span aria-hidden className={`block h-5 w-2.5 ${onInk ? "bg-sage" : "bg-guard"}`} />
      <span className="text-l font-bold leading-none tracking-tight">sentra</span>
    </Link>
  );
}
