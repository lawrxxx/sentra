"use client";

import { Check, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useConnect, useConnection, useConnectors, useDisconnect, useSwitchChain } from "wagmi";
import { Button } from "@/components/ui/Button";
import { chains, networks } from "@/config/chains";
import { errorMessage, shortAddress } from "@/lib/format";

/** Connect / account control. Opens a small panel in place, no modal library. */
export function WalletButton({ size = "small" }: { size?: "small" | "large" }) {
  const { address, isConnected, status } = useConnection();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onClick = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.addEventListener("mousedown", onClick);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("mousedown", onClick);
    };
  }, [open]);

  // Close the panel once a connection is made.
  const [wasConnected, setWasConnected] = useState(isConnected);
  if (wasConnected !== isConnected) {
    setWasConnected(isConnected);
    if (isConnected) setOpen(false);
  }

  const small = size === "small" ? "min-h-11! px-4! text-s!" : "";
  return (
    <div ref={ref} className="relative">
      <Button
        variant={isConnected ? "secondary" : "primary"}
        className={small}
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="dialog"
      >
        {isConnected ? (
          <>
            <span aria-hidden className="block h-2.5 w-2.5 rounded-full bg-forest" />
            <span className="tabular">{shortAddress(address)}</span>
          </>
        ) : status === "connecting" || status === "reconnecting" ? (
          "Connecting…"
        ) : (
          "Connect wallet"
        )}
      </Button>
      {open && (
        <div
          role="dialog"
          aria-label={isConnected ? "Your wallet" : "Connect a wallet"}
          className={`absolute z-30 mt-2 w-[min(23rem,calc(100vw-2.5rem))] rounded-lg bg-mint p-6 ${size === "large" ? "left-0 md:left-auto md:right-0" : "right-0"}`}
        >
          {isConnected ? <AccountPanel onDone={() => setOpen(false)} /> : <ConnectPanel onClose={() => setOpen(false)} />}
        </div>
      )}
    </div>
  );
}

function ConnectPanel({ onClose }: { onClose: () => void }) {
  const connectors = useConnectors();
  const connect = useConnect();
  return (
    <div>
      <div className="flex items-start justify-between gap-4">
        <p className="text-l font-bold">Connect your wallet</p>
        <button onClick={onClose} aria-label="Close" className="-mr-2 -mt-1 rounded-md p-2 hover:bg-fern">
          <X size={20} aria-hidden />
        </button>
      </div>
      <p className="mt-2">Sentra uses it to see your money and to ask you before anything changes.</p>
      <div className="mt-5 grid gap-2">
        {(connectors as readonly unknown[]).length === 0 && (
          <p className="rounded-md bg-ivory p-4">
            We couldn&apos;t find a wallet in this browser. Install one such as MetaMask or Rabby, then reload the page.
          </p>
        )}
        {connectors.map((c) => (
          <Button
            key={c.uid}
            variant="light"
            className="justify-start!"
            disabled={connect.isPending}
            onClick={() => connect.mutate({ connector: c })}
          >
            {connect.isPending ? "Check your wallet…" : c.name === "Injected" ? "Browser wallet" : c.name}
          </Button>
        ))}
      </div>
      {connect.error && (
        <p role="alert" className="mt-3 text-s font-bold">
          {errorMessage(connect.error)}
        </p>
      )}
      <p className="mt-5 text-s text-stone">Sentra will never ask for your recovery phrase or private key.</p>
    </div>
  );
}

function AccountPanel({ onDone }: { onDone: () => void }) {
  const { address, chainId, connector } = useConnection();
  const disconnect = useDisconnect();
  const switchChain = useSwitchChain();
  return (
    <div>
      <p className="text-s text-stone">Connected with {connector?.name === "Injected" ? "your browser wallet" : (connector?.name ?? "your wallet")}</p>
      <p className="tabular mt-1 break-all font-bold">{address}</p>

      <p className="mt-6 font-bold">Networks</p>
      <p className="mt-1 text-s">Sentra works across three test networks. Your wallet switches for you when needed.</p>
      <ul className="mt-3 grid gap-1.5">
        {chains.map((c) => {
          const active = c.id === chainId;
          return (
            <li key={c.id}>
              <button
                className={`flex w-full items-center justify-between gap-3 rounded-md px-4 py-3 text-left ${active ? "bg-fern" : "bg-ivory hover:bg-fern"}`}
                onClick={() => !active && switchChain.mutate({ chainId: c.id })}
                disabled={switchChain.isPending}
              >
                <span>
                  <span className="block text-s font-bold">{networks[c.id].name}</span>
                  <span className="block text-s">{networks[c.id].role}</span>
                </span>
                {active ? (
                  <span className="inline-flex items-center gap-1 text-s font-bold">
                    <Check size={16} aria-hidden /> In use
                  </span>
                ) : (
                  <span className="text-s font-bold">Switch</span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
      {switchChain.error && (
        <p role="alert" className="mt-3 text-s font-bold">
          {errorMessage(switchChain.error)}
        </p>
      )}
      <Button
        variant="quiet"
        className="mt-5 text-s!"
        onClick={() => {
          disconnect.mutate();
          onDone();
        }}
      >
        Disconnect
      </Button>
    </div>
  );
}
