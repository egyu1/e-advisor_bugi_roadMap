import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input className={cn("advisor-input", className)} {...props} />;
}

export function SearchInput(props: Omit<ComponentProps<"input">, "type">) {
  return (
    <div className="advisor-search">
      <svg aria-hidden="true" width="18" height="18" viewBox="0 0 20 20"
        fill="none" stroke="currentColor" strokeWidth="2">
        <circle cx="8" cy="8" r="6" />
        <path d="M12.5 12.5 18 18" />
      </svg>
      <Input {...props} type="search" />
    </div>
  );
}

export function Select({ className, ...props }: ComponentProps<"select">) {
  return <select className={cn("advisor-input", className)} {...props} />;
}
