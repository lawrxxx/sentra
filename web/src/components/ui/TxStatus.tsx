import { ArrowUpRight } from "lucide-react";
import type { SupportedChainId } from "@/config/chains";
import { networks, txUrl } from "@/config/chains";
import type { TxPhase } from "@/hooks/useTx";
import { StatusIcon } from "./Status";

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
  const tone = phase === "success" ? "done" : phase === "error" ? "attention" : "working";
  return (
    <div
      role="status"
      aria-live="polite"
      className={`mt-4 flex items-start gap-3 rounded-sm px-3.5 py-3 text-s ${phase === "success" ? "bg-greenwash" : phase === "error" ? "bg-coralwash" : "bg-amberwash"} animate-arrive`}
    >
      <span className="mt-px">
        <StatusIcon tone={tone} />
      </span>
      <div className="min-w-0">
        <p className={phase === "error" || phase === "success" ? "font-bold" : ""}>
          {phase === "error" ? error : phase === "success" ? (successText ?? text.success) : text[phase]}
        </p>
        {hash && (
          <a href={txUrl(chainId, hash)} target="_blank" rel="noreferrer" className="mt-0.5 inline-flex items-center gap-1 text-muted hover:text-fg">
            View on {networks[chainId].explorerName} <ArrowUpRight size={14} aria-hidden />
          </a>
        )}
      </div>
    </div>
  );
}
