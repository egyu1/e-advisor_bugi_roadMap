import { type ReactNode } from "react";
import { cn } from "@/lib/cn";

export function Alert({
  children,
  tone = "info",
}: {
  children: ReactNode;
  tone?: "info" | "success" | "error";
}) {
  return (
    <div
      className={cn(
        "rounded-[10px] p-3 text-sm font-bold",
        tone === "info" && "bg-primary-light text-primary-hover",
        tone === "success" && "bg-success-light text-success",
        tone === "error" && "bg-danger-light text-danger",
      )}
      role={tone === "error" ? "alert" : "status"}
    >
      {children}
    </div>
  );
}
