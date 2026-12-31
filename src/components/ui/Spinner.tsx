import { cn } from "@/lib/cn";

export function Spinner({
  label,
  size = "small",
}: {
  label: string;
  size?: "small" | "medium";
}) {
  return (
    <span
      role="status"
      className="inline-flex items-center gap-2 text-[13px] text-muted"
    >
      <span
        aria-hidden="true"
        className={cn(
          "rounded-full border-2 border-primary border-r-transparent motion-safe:animate-spin",
          size === "small" ? "size-4" : "size-6",
        )}
      />
      {label}
    </span>
  );
}
