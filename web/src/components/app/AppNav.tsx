"use client";

import { Activity, FlaskConical, House, ShieldCheck, Wallet } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const items: { href: string; label: string; short?: string; icon: typeof House; also?: string[] }[] = [
  { href: "/app", label: "Home", icon: House },
  { href: "/app/vault", label: "Money", icon: Wallet },
  { href: "/app/rules", label: "Protection", short: "Protect", icon: ShieldCheck, also: ["/app/protect"] },
  { href: "/app/activity", label: "Activity", icon: Activity, also: ["/app/incidents"] },
  { href: "/app/testnet", label: "Try it", icon: FlaskConical },
];

function useActive() {
  const path = usePathname();
  return (item: (typeof items)[number]) =>
    item.href === "/app" ? path === "/app" : [item.href, ...(item.also ?? [])].some((h) => path.startsWith(h));
}

/** Top navigation on larger screens. */
export function AppNav() {
  const isActive = useActive();
  return (
    <nav aria-label="App" className="hidden md:block">
      <ul className="flex gap-1">
        {items.map((item) => {
          const active = isActive(item);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`block rounded-md px-4 py-2 font-bold no-underline ${active ? "bg-mint text-forest" : "text-stone hover:text-charcoal"}`}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** Bottom tab bar on phones, within thumb reach. */
export function MobileTabBar() {
  const isActive = useActive();
  return (
    <nav aria-label="App" className="fixed inset-x-0 bottom-0 z-20 bg-mint pb-[env(safe-area-inset-bottom)] md:hidden">
      <ul className="grid grid-cols-5">
        {items.map((item) => {
          const active = isActive(item);
          const Icon = item.icon;
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-col items-center gap-1 px-1 pb-2.5 pt-3 text-s no-underline ${active ? "font-bold text-forest" : "text-stone"}`}
              >
                <span className={`flex h-8 w-12 items-center justify-center rounded-md ${active ? "bg-fern text-charcoal" : ""}`}>
                  <Icon size={20} strokeWidth={active ? 2.5 : 2} aria-hidden />
                </span>
                {item.short ?? item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
