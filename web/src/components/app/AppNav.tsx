"use client";

import { Activity, FlaskConical, House, ShieldCheck, Wallet } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Wordmark } from "@/components/ui/Wordmark";
import { WalletButton } from "@/wallet/WalletPanel";

const items = [
  { href: "/app", label: "Home", icon: House, also: [] as string[] },
  { href: "/app/vault", label: "Money", icon: Wallet, also: [] },
  { href: "/app/rules", label: "Protect", icon: ShieldCheck, also: ["/app/protect"] },
  { href: "/app/activity", label: "Activity", icon: Activity, also: ["/app/incidents"] },
];

const TRY = "/app/testnet";

function useActive() {
  const path = usePathname();
  return (href: string, also: string[] = []) =>
    href === "/app" ? path === "/app" : [href, ...also].some((h) => path === h || path.startsWith(`${h}/`));
}

/** Desktop: a calm column on the left with the four places, the demo, and the wallet. */
export function Sidebar() {
  const isActive = useActive();
  const tryActive = isActive(TRY);
  return (
    <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col px-4 py-6 lg:flex">
      <div className="px-3">
        <Wordmark href="/app" />
      </div>
      <nav aria-label="App" className="mt-10">
        <ul className="grid gap-0.5">
          {items.map(({ href, label, icon: Icon, also }) => {
            const active = isActive(href, also);
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-3 rounded-sm px-3 py-2.5 no-underline ${
                    active ? "bg-card font-bold text-ink" : "text-muted hover:bg-sand hover:text-ink"
                  }`}
                >
                  <Icon size={19} strokeWidth={active ? 2.4 : 2} aria-hidden className={active ? "text-forest" : ""} />
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="mt-auto grid gap-4">
        <Link
          href={TRY}
          aria-current={tryActive ? "page" : undefined}
          className={`block rounded-sm px-3 py-3 no-underline ${tryActive ? "bg-card" : "hover:bg-sand"}`}
        >
          <span className="flex items-center gap-2 text-s font-bold">
            <FlaskConical size={16} aria-hidden className="text-forest" /> Try Sentra
          </span>
          <span className="mt-0.5 block text-s text-muted">Test tokens, a demo protocol and a guided run-through.</span>
        </Link>
        <WalletButton placement="sidebar" />
      </div>
    </aside>
  );
}

/** Phones and tablets: a slim header with the wallet, and a link into test mode. */
export function MobileHeader() {
  const isActive = useActive();
  return (
    <header className="sticky top-0 z-30 flex items-center justify-between gap-3 bg-paper px-4 py-2.5 lg:hidden">
      <Wordmark href="/app" />
      <div className="flex items-center gap-1">
        <Link
          href={TRY}
          aria-current={isActive(TRY) ? "page" : undefined}
          className={`flex min-h-9 items-center gap-1.5 rounded-sm px-2.5 text-s font-bold no-underline ${isActive(TRY) ? "bg-card text-forest" : "text-muted hover:bg-sand"}`}
        >
          <FlaskConical size={16} aria-hidden /> Try
        </Link>
        <WalletButton placement="header" />
      </div>
    </header>
  );
}

/** Four tabs within thumb reach. Try Sentra lives in the header so the bar stays light. */
export function BottomNav() {
  const isActive = useActive();
  return (
    <nav aria-label="App" className="fixed inset-x-0 bottom-0 z-30 bg-card pb-[env(safe-area-inset-bottom)] lg:hidden">
      <ul className="mx-auto grid max-w-md grid-cols-4">
        {items.map(({ href, label, icon: Icon, also }) => {
          const active = isActive(href, also);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`relative flex flex-col items-center gap-0.5 pb-2 pt-2.5 text-s no-underline ${active ? "font-bold text-forest" : "text-muted"}`}
              >
                {active && <span aria-hidden className="absolute inset-x-6 top-0 h-0.5 rounded-full bg-forest" />}
                <Icon size={21} strokeWidth={active ? 2.4 : 1.9} aria-hidden />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
