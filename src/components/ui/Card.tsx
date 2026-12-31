import { type ReactNode } from "react";
import { cn } from "@/lib/cn";

export function Card({
  title,
  children,
  className,
}: {
  title?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("advisor-card", className)}>
      {title && <h2 className="advisor-card-title">{title}</h2>}
      {children}
    </section>
  );
}
