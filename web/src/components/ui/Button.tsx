import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";

/**
 * primary: the one thing to do next on a screen. Electric lime with midnight text.
 * secondary: a real option that isn't the main one. Slate on navy.
 * quiet: a text action, for things that are available but not encouraged.
 */
type Variant = "primary" | "secondary" | "quiet";
type Size = "m" | "s";

const styles: Record<Variant, string> = {
  primary: "bg-lime text-night hover:bg-[#d4f78a] active:bg-[#b5e055] disabled:bg-slate disabled:text-subtle",
  secondary: "bg-slate text-fg hover:bg-line active:bg-slate disabled:text-subtle disabled:hover:bg-slate",
  quiet: "bg-transparent text-lime underline-offset-4 hover:underline disabled:text-subtle px-0! min-h-0!",
};

const sizes: Record<Size, string> = {
  m: "min-h-12 px-6",
  s: "min-h-10 px-4 text-s",
};

const base =
  "inline-flex items-center justify-center gap-2 font-bold rounded-sm cursor-pointer disabled:cursor-not-allowed select-none text-center no-underline active:translate-y-px disabled:active:translate-y-0";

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
