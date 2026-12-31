"use client";
import { Button } from "./Button";
import { Dialog, type DialogProps } from "./Dialog";

export function ConfirmDialog({
  confirmLabel,
  onConfirm,
  danger = false,
  ...props
}: Omit<DialogProps, "footer"> & {
  confirmLabel: string;
  onConfirm: () => void;
  danger?: boolean;
}) {
  return (
    <Dialog
      {...props}
      footer={
        <>
          <Button
            variant="secondary"
            disabled={props.pending}
            onClick={props.onClose}
          >
            취소
          </Button>
          <Button
            variant={danger ? "danger" : "primary"}
            loading={props.pending}
            onClick={onConfirm}
          >
            {confirmLabel}
          </Button>
        </>
      }
    />
  );
}
