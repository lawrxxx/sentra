"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  { href: "/app", label: "Overview" },
  { href: "/app/vault", label: "Vault" },
  { href: "/app/rules", label: "Protection" },
  { href: "/app/activity", label: "Activity" },
  { href: "/app/testnet", label: "Test tools" },
];

export function AppNav() {
  const path = usePathname();
  return (
    <nav aria-label="App" className="-mx-5 overflow-x-auto px-5 md:mx-0 md:px-0">
      <ul className="flex gap-6 whitespace-nowrap text-s font-bold">
        {items.map((item) => {
          const active = item.href === "/app" ? path === "/app" : path.startsWith(item.href);
          return (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`block py-2 no-underline ${active ? "text-ink underline decoration-2 decoration-guard underline-offset-8" : "text-ash hover:text-ink"}`}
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
