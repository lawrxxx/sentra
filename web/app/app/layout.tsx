import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AppNav } from "@/components/app/AppNav";
import { ConfigNotice, NetworkNotice, TestnetStrip } from "@/components/app/Notices";
import { Wordmark } from "@/components/ui/Wordmark";
import { Providers } from "@/wallet/Providers";
import { WalletButton } from "@/wallet/WalletPanel";

export const metadata: Metadata = { title: { default: "Overview", template: "%s — Sentra" } };

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <Providers>
      <ConfigNotice />
      <TestnetStrip />
      <header className="mx-auto max-w-6xl px-5 pt-5 md:px-8 md:pt-6">
        <div className="flex items-center justify-between gap-4">
          <Wordmark href="/app" />
          <WalletButton />
        </div>
        <div className="mt-4">
          <AppNav />
        </div>
      </header>
      <NetworkNotice />
      <main className="mx-auto max-w-6xl px-5 pb-24 pt-8 md:px-8 md:pt-12">{children}</main>
    </Providers>
  );
}
