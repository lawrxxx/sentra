import type { Metadata } from "next";
import type { ReactNode } from "react";
import { BottomNav, MobileHeader, Sidebar } from "@/components/app/AppNav";
import { ConfigNotice, NetworkNotice, TestnetNote } from "@/components/app/Notices";
import { Providers } from "@/wallet/Providers";

export const metadata: Metadata = { title: { default: "Home", template: "%s · Sentra" } };

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <Providers>
      <div className="lg:flex">
        <Sidebar />
        <div className="min-w-0 flex-1">
          <MobileHeader />
          <main className="mx-auto max-w-[72rem] px-4 pb-28 pt-4 sm:px-6 lg:px-10 lg:pb-16 lg:pt-10">
            <ConfigNotice />
            <NetworkNotice />
            {children}
            <TestnetNote />
          </main>
        </div>
      </div>
      <BottomNav />
    </Providers>
  );
}
