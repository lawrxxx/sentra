import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AppNav, MobileTabBar } from "@/components/app/AppNav";
import { ConfigNotice, NetworkNotice, TestnetStrip } from "@/components/app/Notices";
import { Wordmark } from "@/components/ui/Wordmark";
import { Providers } from "@/wallet/Providers";
import { WalletButton } from "@/wallet/WalletPanel";

export const metadata: Metadata = { title: { default: "Home", template: "%s · Sentra" } };

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <Providers>
      <ConfigNotice />
      <TestnetStrip />
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-6 px-5 py-4 md:px-8 md:py-5">
        <Wordmark href="/app" />
        <AppNav />
        <WalletButton />
      </header>
      <NetworkNotice />
      <main className="mx-auto max-w-6xl px-5 pb-32 pt-6 md:px-8 md:pb-24 md:pt-10">{children}</main>
      <MobileTabBar />
    </Providers>
  );
}
