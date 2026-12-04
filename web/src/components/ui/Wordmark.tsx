import Link from "next/link";

/** Sentra's mark: a lime tile holding a guard, a cupped shape keeping a coin safe. */
export function SentraMark({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 28 28" className={`shrink-0 ${className}`}>
      <rect width="28" height="28" rx="7" className="fill-lime" />
      <path d="M8.5 8v6.5a5.5 5.5 0 0 0 11 0V8" fill="none" strokeWidth="3" strokeLinecap="round" className="stroke-night" />
      <circle cx="14" cy="13.25" r="2.1" className="fill-night" />
    </svg>
  );
}

export function Wordmark({ href = "/", onLime = false }: { href?: string; onLime?: boolean }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2.5 no-underline" aria-label="Sentra home">
      <SentraMark />
      <span className={`display text-l leading-none ${onLime ? "text-night" : "text-fg"}`}>sentra</span>
    </Link>
  );
}
