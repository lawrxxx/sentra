"use client";

import {
  Activity,
  FlaskConical,
  House,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Wordmark } from "@/components/ui/Wordmark";
import { WalletButton } from "@/wallet/WalletPanel";

const items = [
  { href: "/app", label: "Home", icon: House, also: [] as string[] },
  { href: "/app/vault", label: "Money", icon: Wallet, also: [] },
  {
    href: "/app/rules",
    label: "Protect",
    icon: ShieldCheck,
    also: ["/app/protect"],
  },
  {
    href: "/app/activity",
    label: "Activity",
    icon: Activity,
    also: ["/app/incidents"],
  },
  { href: "/app/testnet", label: "Try it", icon: FlaskConical, also: [] },
];

function useActive() {
  const path = usePathname();
  return (href: string, also: string[] = []) =>
    href === "/app"
      ? path === "/app"
      : [href, ...also].some((h) => path === h || path.startsWith(`${h}/`));
}

/** Desktop: a navy column with the five places and the wallet. The current place gets a lime edge. */
export function Sidebar() {
  const isActive = useActive();
  return (
    <div className="hidden w-64 shrink-0 bg-navy lg:block">
      <aside className="sticky top-0 flex h-dvh flex-col px-4 py-6">
        <div className="px-3">
          <Wordmark href="/app" />
        </div>
        <nav aria-label="App" className="mt-10">
          <ul className="grid gap-1">
            {items.map(({ href, label, icon: Icon, also }, i) => {
              const active = isActive(href, also);
              return (
                <li key={href} className={i === items.length - 1 ? "mt-6" : ""}>
                  {i === items.length - 1 && (
                    <p className="mb-2 px-3 text-s text-subtle">Test mode</p>
                  )}
                  <Link
                    href={href}
                    aria-current={active ? "page" : undefined}
                    className={`relative flex min-h-11 items-center gap-3 rounded-sm px-3 no-underline ${
                      active
                        ? "bg-slate font-bold text-fg"
                        : "text-muted hover:bg-slate/60 hover:text-fg"
                    }`}
                  >
                    {active && (
                      <span
                        aria-hidden
                        className="absolute inset-y-2 left-0 w-1 rounded-full bg-lime"
                      />
                    )}
                    <Icon
                      size={19}
                      strokeWidth={active ? 2.4 : 2}
                      aria-hidden
                      className={active ? "text-lime" : ""}
                    />
                    {label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="mt-auto rounded-sm bg-night/60 p-2">
          <WalletButton placement="sidebar" />
        </div>
      </aside>
    </div>
  );
}

/** Phones and tablets: a slim header with the brand and the wallet. */
export function MobileHeader() {
  return (
    <header className="sticky top-0 z-30 flex items-center justify-between gap-3 bg-night/90 px-4 py-3 backdrop-blur lg:hidden">
      <Wordmark href="/app" />
      <WalletButton placement="header" />
    </header>
  );
}

/** Five tabs within thumb reach. The current one is lime, with its label in bold. */
export function BottomNav() {
  const isActive = useActive();
  return (
    <nav
      aria-label="App"
      className="fixed inset-x-0 bottom-0 z-30 bg-navy pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <ul className="mx-auto grid max-w-lg grid-cols-5">
        {items.map(({ href, label, icon: Icon, also }) => {
          const active = isActive(href, also);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`relative flex min-h-15 flex-col items-center justify-center gap-1 text-s no-underline ${active ? "font-bold text-lime" : "text-muted"}`}
              >
                {active && (
                  <span
                    aria-hidden
                    className="absolute inset-x-5 top-0 h-1 rounded-b-full bg-lime"
                  />
                )}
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
