import { ArrowUpRight, Check, CircleAlert, Clock } from "lucide-react";
import type { SupportedChainId } from "@/config/chains";
import { networks, txUrl } from "@/config/chains";
import type { TxPhase } from "@/hooks/useTx";

const text: Record<TxPhase, string> = {
  idle: "",
  switching: "Your wallet needs to switch networks. Approve the switch to continue.",
  confirm: "Check your wallet to approve this.",
  pending: "Your request is still processing. This usually takes a few seconds.",
  success: "Done.",
  error: "",
};

/** Honest transaction feedback: it only says "done" once the network has confirmed it. */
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
  const Icon = phase === "success" ? Check : phase === "error" ? CircleAlert : Clock;
  return (
    <div role="status" aria-live="polite" className="mt-4 flex items-start gap-3 text-s">
      <span
        aria-hidden
        className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${
          phase === "success" ? "bg-forest text-ivory" : phase === "error" ? "bg-charcoal text-ivory" : "bg-fern text-charcoal"
        }`}
      >
        <Icon size={14} strokeWidth={2.5} />
      </span>
      <div>
        <p className={phase === "error" || phase === "success" ? "font-bold" : ""}>
          {phase === "error" ? error : phase === "success" ? (successText ?? text.success) : text[phase]}
        </p>
        {hash && (
          <a href={txUrl(chainId, hash)} target="_blank" rel="noreferrer" className="mt-0.5 inline-flex items-center gap-1 text-stone hover:text-charcoal">
            View on {networks[chainId].explorerName} <ArrowUpRight size={15} aria-hidden />
          </a>
        )}
      </div>
    </div>
  );
}
