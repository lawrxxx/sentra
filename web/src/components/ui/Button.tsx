import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";

type Variant = "primary" | "secondary" | "light" | "quiet";

const styles: Record<Variant, string> = {
  primary: "bg-forest text-ivory hover:bg-charcoal disabled:bg-stone disabled:text-ivory",
  secondary: "bg-mint text-charcoal hover:bg-fern disabled:text-stone disabled:hover:bg-mint",
  light: "bg-ivory text-charcoal hover:bg-fern disabled:text-stone",
  quiet: "bg-transparent text-charcoal underline hover:text-forest disabled:text-stone px-0! min-h-0!",
};

const base =
  "inline-flex items-center justify-center gap-2 min-h-12 px-6 text-m font-bold rounded-md cursor-pointer disabled:cursor-not-allowed select-none text-center";

export function Button({
  variant = "primary",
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
  variant = "primary",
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
