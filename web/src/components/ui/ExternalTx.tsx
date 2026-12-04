import { ArrowUpRight } from "lucide-react";
import { networks, txUrl, type SupportedChainId } from "@/config/chains";

/** A link to the transaction on a block explorer, for people who want to check for themselves. */
export function ExternalTx({ chainId, hash, label }: { chainId: SupportedChainId; hash?: string; label?: string }) {
  if (!hash) return null;
  return (
    <a
      href={txUrl(chainId, hash)}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-1 text-s text-stone hover:text-charcoal"
    >
      {label ?? `View on ${networks[chainId].explorerName}`} <ArrowUpRight size={15} aria-hidden className="shrink-0" />
    </a>
  );
}
