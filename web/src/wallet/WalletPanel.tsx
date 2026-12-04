"use client";

import { Check, KeyRound, X } from "lucide-react";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useConnect, useConnection, useConnectors, useDisconnect, useSwitchChain } from "wagmi";
import { Button, buttonClass } from "@/components/ui/Button";
import { chains, networks } from "@/config/chains";
import { errorMessage, shortAddress } from "@/lib/format";

/**
 * One wallet experience for the whole app. Any "Connect wallet" button opens the same dialog,
 * so connecting looks and works the same wherever someone starts it.
 */
const WalletDialogContext = createContext<{ open: () => void }>({ open: () => {} });

export function useWalletDialog() {
  return useContext(WalletDialogContext);
}

export function WalletDialogProvider({ children }: { children: ReactNode }) {
  const [isOpen, setOpen] = useState(false);
  const { isConnected } = useConnection();

  // Close once a connection is made.
  const [wasConnected, setWasConnected] = useState(isConnected);
  if (wasConnected !== isConnected) {
    setWasConnected(isConnected);
    if (isConnected) setOpen(false);
  }

  return (
    <WalletDialogContext.Provider value={{ open: () => setOpen(true) }}>
      {children}
      {isOpen && <WalletDialog onClose={() => setOpen(false)} />}
    </WalletDialogContext.Provider>
  );
}

function WalletDialog({ onClose }: { onClose: () => void }) {
  const { isConnected } = useConnection();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    const previous = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    return () => {
      document.removeEventListener("keydown", onKey);
      previous?.focus?.();
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6">
      <div aria-hidden className="absolute inset-0 bg-night/75 backdrop-blur-[2px]" onClick={onClose} />
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby="wallet-dialog-title"
        className="relative max-h-[90dvh] w-full overflow-y-auto rounded-t-md bg-navy shadow-lift px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-5 sm:max-w-md sm:rounded-md sm:p-7"
      >
        <button onClick={onClose} aria-label="Close" className="absolute right-3 top-3 rounded-sm p-2 text-muted hover:bg-slate hover:text-fg">
          <X size={20} aria-hidden />
        </button>
        {isConnected ? <AccountPanel onDone={onClose} /> : <ConnectPanel />}
      </div>
    </div>
  );
}

function ConnectPanel() {
  const connectors = useConnectors();
  const connect = useConnect();
  return (
    <div>
      <h2 id="wallet-dialog-title" className="display pr-10 text-l">
        Connect your wallet
      </h2>
      <p className="mt-2 text-muted">Sentra uses it to show your money and to ask you before anything changes.</p>
      <div className="mt-6 grid gap-2">
        {(connectors as readonly unknown[]).length === 0 && (
          <p className="rounded-sm bg-slate p-4 text-s">
            We couldn&apos;t find a wallet in this browser. Install one such as MetaMask or Rabby, then reload the page.
          </p>
        )}
        {connectors.map((c, i) => (
          <button
            key={c.uid}
            data-autofocus={i === 0 ? true : undefined}
            disabled={connect.isPending}
            onClick={() => connect.mutate({ connector: c })}
            className="flex min-h-13 items-center justify-between gap-3 rounded-sm bg-slate px-4 text-left font-bold hover:bg-limewash disabled:cursor-wait"
          >
            {c.name === "Injected" ? "Browser wallet" : c.name}
            <span className="text-s font-normal text-muted">{connect.isPending ? "Check your wallet…" : "Connect"}</span>
          </button>
        ))}
      </div>
      {connect.error && (
        <p role="alert" className="mt-3 text-s font-bold text-coral">
          {errorMessage(connect.error)}
        </p>
      )}
      <p className="mt-6 flex items-start gap-2.5 text-s text-muted">
        <KeyRound size={16} aria-hidden className="mt-0.5 shrink-0" />
        Sentra will never ask for your recovery phrase or private key. Connecting only shares your public address.
      </p>
    </div>
  );
}

function AccountPanel({ onDone }: { onDone: () => void }) {
  const { address, chainId, connector } = useConnection();
  const disconnect = useDisconnect();
  const switchChain = useSwitchChain();
  return (
    <div>
      <h2 id="wallet-dialog-title" className="display pr-10 text-l">
        Your wallet
      </h2>
      <p className="mt-1 text-s text-muted">
        Connected with {connector?.name === "Injected" ? "your browser wallet" : (connector?.name ?? "your wallet")}
      </p>
      <p className="tabular mt-3 break-all rounded-sm bg-slate px-3.5 py-2.5 text-s">{address}</p>

      <h3 className="mt-6 font-bold">Networks</h3>
      <p className="mt-0.5 text-s text-muted">Sentra works across three test networks. Your wallet switches for you when needed.</p>
      <ul className="mt-3 grid gap-1">
        {chains.map((c, i) => {
          const active = c.id === chainId;
          return (
            <li key={c.id}>
              <button
                data-autofocus={i === 0 ? true : undefined}
                className={`flex w-full items-center justify-between gap-3 rounded-sm px-3.5 py-2.5 text-left ${active ? "bg-limewash" : "hover:bg-slate"}`}
                onClick={() => !active && switchChain.mutate({ chainId: c.id })}
                disabled={switchChain.isPending}
              >
                <span>
                  <span className="block text-s font-bold">{networks[c.id].name}</span>
                  <span className="block text-s text-muted">{networks[c.id].role}</span>
                </span>
                {active ? (
                  <span className="inline-flex items-center gap-1 text-s font-bold text-lime">
                    <Check size={15} aria-hidden /> In use
                  </span>
                ) : (
                  <span className="text-s font-bold text-lime">Switch</span>
                )}
              </button>
            </li>
          );
        })}
      </ul>
      {switchChain.error && (
        <p role="alert" className="mt-3 text-s font-bold text-coral">
          {errorMessage(switchChain.error)}
        </p>
      )}
      <Button
        variant="secondary"
        className="mt-6 w-full"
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

/** Opens the shared wallet dialog. */
export function ConnectButton({ className = "", size = "m" }: { className?: string; size?: "m" | "s" }) {
  const { open } = useWalletDialog();
  const { status } = useConnection();
  const busy = status === "connecting" || status === "reconnecting";
  return (
    <button className={buttonClass("primary", size, className)} onClick={open} aria-haspopup="dialog">
      {busy ? "Connecting…" : "Connect wallet"}
    </button>
  );
}

/** The wallet control in the app's navigation: connect, or show who's connected. */
export function WalletButton({ placement }: { placement: "sidebar" | "header" }) {
  const { address, isConnected } = useConnection();
  const { open } = useWalletDialog();
  if (!isConnected) return <ConnectButton size="s" className={placement === "sidebar" ? "w-full" : ""} />;
  return (
    <button
      onClick={open}
      aria-haspopup="dialog"
      aria-label={`Your wallet, ${shortAddress(address)}`}
      className={`flex items-center gap-2.5 rounded-sm text-left hover:bg-slate ${placement === "sidebar" ? "w-full px-3 py-2.5" : "min-h-9 px-2.5"}`}
    >
      <span aria-hidden className="relative flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-limewash text-lime">
        <span className="block h-2 w-2 rounded-full bg-lime" />
      </span>
      <span className="min-w-0">
        {placement === "sidebar" && <span className="block text-s text-muted">Connected</span>}
        <span className="tabular block text-s font-bold">{shortAddress(address)}</span>
      </span>
    </button>
  );
}
