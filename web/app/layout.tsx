import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Sentra — your money. always guarded.", template: "%s — Sentra" },
  description:
    "Set your protection rules once. Sentra watches for risk and acts when it matters. Event-triggered protection for DeFi funds, powered by Reactive Network.",
};

export const viewport: Viewport = {
  themeColor: "#f3f0e8",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
