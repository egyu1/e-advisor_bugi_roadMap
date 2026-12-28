import { type ReactNode } from "react";
import { cn } from "@/lib/cn";

const badgeColors = {
  required: "bg-primary-light text-primary-hover",
  completed: "bg-success-light text-success",
  ongoing: "bg-disabled text-muted",
};
export function Badge({
  variant,
  children,
}: {
  variant: keyof typeof badgeColors;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex rounded-[20px] px-3 py-1.5 text-[13px] font-bold",
        badgeColors[variant],
      )}
    >
      {children}
    </span>
  );
}
