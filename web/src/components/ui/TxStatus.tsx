import { ExternalLink } from "lucide-react";
import type { SupportedChainId } from "@/config/chains";
import { networks, txUrl } from "@/config/chains";
import type { TxPhase } from "@/hooks/useTx";

const text: Record<TxPhase, string> = {
  idle: "",
  switching: "Switch network in your wallet to continue.",
  confirm: "Confirm in your wallet.",
  pending: "Submitted. Waiting for the network to include it.",
  success: "Confirmed on-chain.",
  error: "",
};

/** Truthful transaction feedback: never claims success before the receipt says so. */
export function TxStatus({
  phase,
  hash,
  error,
  chainId,
  successText,
}: {
  phase: TxPhase;
  hash?: string;
  error?: string;
  chainId: SupportedChainId;
  successText?: string;
}) {
  if (phase === "idle") return null;
  return (
    <div role="status" aria-live="polite" className="mt-4 text-s">
      <p className={phase === "error" ? "font-bold" : phase === "success" ? "font-bold text-guard" : ""}>
        {phase === "error" ? error : phase === "success" ? (successText ?? text.success) : text[phase]}
      </p>
      {hash && (
        <a href={txUrl(chainId, hash)} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 text-ash hover:text-ink">
          View on {networks[chainId].explorerName} <ExternalLink size={14} aria-hidden />
        </a>
      )}
    </div>
  );
}
