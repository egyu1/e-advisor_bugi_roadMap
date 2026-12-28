import { type ReactNode } from "react";

export function Field({
  label,
  children,
  htmlFor,
}: {
  label: string;
  children: ReactNode;
  htmlFor: string;
}) {
  return (
    <div className="advisor-field">
      <label htmlFor={htmlFor}>{label}</label>
      {children}
    </div>
  );
}
