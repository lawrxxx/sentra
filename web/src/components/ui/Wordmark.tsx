import Link from "next/link";

/**
 * The Sentra wordmark: a fern leaf-shaped mark (a square with one soft corner, like a folded note
 * tucked safely away) followed by the lowercase name.
 */
export function Wordmark({ href = "/", onForest = false }: { href?: string; onForest?: boolean }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2.5 no-underline" aria-label="Sentra home">
      <span aria-hidden className="block h-6 w-6 rounded-[4px] rounded-tr-[14px] bg-fern" />
      <span className={`text-l font-bold leading-none ${onForest ? "text-ivory" : "text-charcoal"}`}>sentra</span>
    </Link>
  );
}
