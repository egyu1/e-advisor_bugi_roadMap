import { type ReactNode, type ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

export function Button({
  variant = "primary",
  className,
  type = "button",
  loading = false,
  loadingLabel = "처리 중…",
  disabled,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "quiet" | "danger" | "tab" | "plain";
  loading?: boolean;
  loadingLabel?: ReactNode;
}) {
  return (
    <button
      type={type}
      className={cn(
        variant === "tab"
          ? "advisor-tab advisor-tab-soft"
          : variant === "plain"
            ? undefined
            : `advisor-button advisor-button-${variant}`,
        className,
      )}
      {...props}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
    >
      {loading ? loadingLabel : children}
    </button>
  );
}
