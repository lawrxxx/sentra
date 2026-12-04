import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";

/**
 * primary: the one thing to do next on a screen. Forest.
 * secondary: a real option that isn't the main one. Sand.
 * quiet: a text action, for things that are available but not encouraged.
 */
type Variant = "primary" | "secondary" | "quiet";
type Size = "m" | "s";

const styles: Record<Variant, string> = {
  primary: "bg-forest text-card hover:bg-ink disabled:bg-sand disabled:text-muted",
  secondary: "bg-sand text-ink hover:bg-leaf disabled:text-muted disabled:hover:bg-sand",
  quiet: "bg-transparent text-forest underline-offset-4 hover:underline disabled:text-muted px-0! min-h-0!",
};

const sizes: Record<Size, string> = {
  m: "min-h-11 px-5",
  s: "min-h-9 px-3.5 text-s",
};

const base =
  "inline-flex items-center justify-center gap-2 font-bold rounded-sm cursor-pointer disabled:cursor-not-allowed select-none text-center no-underline";

export function buttonClass(variant: Variant = "primary", size: Size = "m", extra = "") {
  return `${base} ${sizes[size]} ${styles[variant]} ${extra}`;
}

export function Button({
  variant = "primary",
  size = "m",
  className = "",
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size; children: ReactNode }) {
  return (
    <button className={buttonClass(variant, size, className)} {...props}>
      {children}
    </button>
  );
}

export function ButtonLink({
  href,
  variant = "primary",
  size = "m",
  className = "",
  children,
}: {
  href: string;
  variant?: Variant;
  size?: Size;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Link href={href} className={buttonClass(variant, size, className)}>
      {children}
    </Link>
  );
}
