import { type ComponentProps } from "react";
import { cn } from "@/lib/cn";

export function Select({ className, ...props }: ComponentProps<"select">) {
  return <select className={cn("advisor-input", className)} {...props} />;
}
