import Link from "next/link";

/**
 * The Sentra wordmark: a forest mark shaped like a folded corner, the part of a page you tuck
 * away to keep safe, followed by the lowercase name in the display face.
 */
export function Wordmark({ href = "/", onForest = false }: { href?: string; onForest?: boolean }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2 no-underline" aria-label="Sentra home">
      <svg aria-hidden viewBox="0 0 24 24" className="h-6 w-6 shrink-0">
        <path d="M4 4h10l6 6v10H4z" className={onForest ? "fill-card" : "fill-forest"} />
        <path d="M14 4v6h6z" className={onForest ? "fill-leaf" : "fill-leaf"} />
      </svg>
      <span className={`display text-l leading-none ${onForest ? "text-card" : "text-ink"}`}>sentra</span>
    </Link>
  );
}
