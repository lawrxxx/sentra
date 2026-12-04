import { ExternalLink } from "lucide-react";
import { networks, txUrl, type SupportedChainId } from "@/config/chains";
import { shortHash } from "@/lib/format";

export function ExternalTx({ chainId, hash, label }: { chainId: SupportedChainId; hash?: string; label?: string }) {
  if (!hash) return <span className="text-ash">Not available</span>;
  return (
    <a
      href={txUrl(chainId, hash)}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-1 tabular break-all hover:text-guard"
      title={`Open in ${networks[chainId].explorerName}`}
    >
      {label ?? shortHash(hash)} <ExternalLink size={14} aria-hidden className="shrink-0" />
    </a>
  );
}
