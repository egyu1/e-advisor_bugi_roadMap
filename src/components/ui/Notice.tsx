import { type ReactNode } from "react";
import { Alert } from "./Alert";

export function Notice({
  children,
  error = false,
}: {
  children: ReactNode;
  error?: boolean;
}) {
  return <Alert tone={error ? "error" : "success"}>{children}</Alert>;
}
