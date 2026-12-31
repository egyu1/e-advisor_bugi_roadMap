import { type ReactNode } from "react";
import { cn } from "@/lib/cn";
import Link from "next/link";

export function ButtonLink({
  href,
  children,
  variant = "secondary",
  className,
}: {
  href: string;
  children: ReactNode;
  variant?: "primary" | "secondary";
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn("advisor-button", `advisor-button-${variant}`, className)}
    >
      {children}
    </Link>
  );
}
