"use client";

import { useEffect, useRef, useState } from "react";
import { useConnect, useConnection, useConnectors, useDisconnect, useSwitchChain } from "wagmi";
import { Button } from "@/components/ui/Button";
import { chains, networks, type SupportedChainId } from "@/config/chains";
import { errorMessage, shortAddress } from "@/lib/format";

/** Connect / account control for the app header. Opens an inline panel, no modal library. */
export function WalletButton() {
  const { address, chainId, isConnected, status } = useConnection();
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

  // Close the panel once a connection is established.
  const [wasConnected, setWasConnected] = useState(isConnected);
  if (wasConnected !== isConnected) {
    setWasConnected(isConnected);
    if (isConnected) setOpen(false);
  }

  const known = chainId !== undefined && chainId in networks;
  return (
    <div ref={ref} className="relative">
      <Button
        variant={isConnected ? "paper" : "ink"}
        className={`min-h-10! px-4! text-s! ${isConnected ? "bg-mist! hover:bg-sage!" : ""}`}
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="dialog"
      >
        {isConnected ? (
          <>
            <span className="tabular">{shortAddress(address)}</span>
            <span className="hidden font-normal sm:inline">{known ? networks[chainId as SupportedChainId].name : "Unsupported network"}</span>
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
          aria-label={isConnected ? "Wallet" : "Connect a wallet"}
          className="absolute right-0 z-30 mt-2 w-[min(22rem,calc(100vw-2.5rem))] bg-ink p-5 text-paper on-ink"
        >
          {isConnected ? <AccountPanel onDone={() => setOpen(false)} /> : <ConnectPanel onDone={() => setOpen(false)} />}
        </div>
      )}
    </div>
  );
}

function ConnectPanel({ onDone }: { onDone: () => void }) {
  const connectors = useConnectors();
  const connect = useConnect();
  return (
    <div>
      <p className="font-bold">Connect a wallet</p>
      <p className="mt-2 text-s text-sage">
        Sentra uses your wallet to see which funds are yours and to ask before anything changes. It will never ask for
        your recovery phrase or private key.
      </p>
      <div className="mt-4 grid gap-2">
        {(connectors as readonly unknown[]).length === 0 && (
          <p className="text-s">
            No browser wallet found. Install a wallet such as MetaMask or Rabby, then reload this page.
          </p>
        )}
        {connectors.map((c) => (
          <Button
            key={c.uid}
            variant="paper"
            className="justify-start!"
            disabled={connect.isPending}
            onClick={() => connect.mutate({ connector: c }, { onSuccess: onDone })}
          >
            {c.name === "Injected" ? "Browser wallet" : c.name}
          </Button>
        ))}
      </div>
      {connect.error && (
        <p role="alert" className="mt-3 text-s font-bold">
          {errorMessage(connect.error)}
        </p>
      )}
    </div>
  );
}

function AccountPanel({ onDone }: { onDone: () => void }) {
  const { address, chainId, connector } = useConnection();
  const disconnect = useDisconnect();
  const switchChain = useSwitchChain();
  return (
    <div>
      <p className="text-s text-sage">Connected with {connector?.name ?? "wallet"}</p>
      <p className="tabular mt-1 break-all font-bold">{address}</p>
      <p className="mt-5 text-s font-bold">Networks Sentra uses</p>
      <p className="mt-1 text-s text-sage">
        Sentra asks your wallet to switch network when an action needs it. You can also switch here.
      </p>
      <ul className="mt-3 grid gap-2">
        {chains.map((c) => {
          const active = c.id === chainId;
          return (
            <li key={c.id}>
              <button
                className={`flex w-full items-start justify-between gap-3 px-3 py-2.5 text-left ${active ? "bg-guard" : "bg-transparent hover:bg-guard"}`}
                onClick={() => !active && switchChain.mutate({ chainId: c.id })}
                disabled={switchChain.isPending}
              >
                <span>
                  <span className="block text-s font-bold">{networks[c.id].name}</span>
                  <span className="block text-s text-sage">{networks[c.id].role}</span>
                </span>
                <span className="shrink-0 text-s font-bold">{active ? "Current" : "Switch"}</span>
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
        className="mt-4 text-paper! hover:text-sage!"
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
