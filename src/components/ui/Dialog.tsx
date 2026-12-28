"use client";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { Button } from "./Button";

export type DialogProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children?: ReactNode;
  footer?: ReactNode;
  pending?: boolean;
};

export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  pending,
}: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!open || !dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      aria-describedby={description ? `${id}-description` : undefined}
      aria-busy={pending || undefined}
      onCancel={(event) => {
        event.preventDefault();
        if (!pending) onClose();
      }}
      className="m-auto w-[min(24rem,90vw)] rounded-2xl border border-line bg-white p-5 font-sans text-sm text-heading backdrop:bg-black/40"
    >
      <div className="flex flex-col gap-3">
        <h2 id={id} className="text-lg font-bold">
          {title}
        </h2>
        {description && (
          <p id={`${id}-description`} className="text-muted">
            {description}
          </p>
        )}
        {children}
        <div className="flex flex-wrap justify-end gap-2">
          {footer ?? (
            <Button variant="secondary" disabled={pending} onClick={onClose}>
              닫기
            </Button>
          )}
        </div>
      </div>
    </dialog>
  );
}
