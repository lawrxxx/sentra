import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";

type Variant = "guard" | "ink" | "paper" | "quiet";

const styles: Record<Variant, string> = {
  guard: "bg-guard text-paper hover:bg-ink disabled:bg-ash",
  ink: "bg-ink text-paper hover:bg-guard disabled:bg-ash",
  paper: "bg-paper text-ink hover:bg-mist disabled:text-ash",
  quiet: "bg-transparent text-ink underline hover:text-guard disabled:text-ash px-0!",
};

const base =
  "inline-flex items-center justify-center gap-2 min-h-12 px-5 text-m font-bold rounded-sm cursor-pointer disabled:cursor-not-allowed select-none";

export function Button({
  variant = "ink",
  className = "",
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; children: ReactNode }) {
  return (
    <button className={`${base} ${styles[variant]} ${className}`} {...props}>
      {children}
    </button>
  );
}

export function ButtonLink({
  href,
  variant = "ink",
  className = "",
  children,
}: {
  href: string;
  variant?: Variant;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link href={href} className={`${base} ${styles[variant]} no-underline ${className}`}>
      {children}
    </Link>
  );
}
