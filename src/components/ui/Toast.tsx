"use client";

import { useEffect, useEffectEvent, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export function Toast({
  children,
  tone = "success",
  duration = 4000,
  onDismiss,
}: {
  children: ReactNode;
  tone?: "success" | "error";
  duration?: number;
  onDismiss: () => void;
}) {
  const dismiss = useEffectEvent(onDismiss);
  useEffect(() => {
    if (duration <= 0) return;
    const timer = window.setTimeout(() => dismiss(), duration);
    return () => window.clearTimeout(timer);
  }, [duration]);

  return (
    <div
      className={cn(
        "fixed bottom-6 left-1/2 z-50 flex w-max max-w-[90vw] -translate-x-1/2 items-center gap-3 rounded-[10px] p-3 text-sm font-bold text-white",
        tone === "error" ? "bg-danger" : "bg-heading",
      )}
    >
      <span role={tone === "error" ? "alert" : "status"}>{children}</span>
      <button
        type="button"
        className="grid size-8 shrink-0 place-items-center rounded-full text-xl leading-none hover:bg-white/20"
        aria-label="알림 닫기"
        onClick={onDismiss}
      >
        ×
      </button>
    </div>
  );
}
