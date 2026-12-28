import Link from "next/link";
import { useId, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export { Input, SearchInput, Select } from "./Inputs";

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
  variant?: "primary" | "secondary" | "quiet" | "danger";
  loading?: boolean;
  loadingLabel?: ReactNode;
}) {
  return (
    <button
      type={type}
      className={cn("advisor-button", `advisor-button-${variant}`, className)}
      {...props}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
    >
      {loading ? loadingLabel : children}
    </button>
  );
}

export function ButtonLink({
  href,
  children,
  variant = "secondary",
  className,
}: {
  href: string;
  children: ReactNode;
  variant?: "primary" | "secondary";
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn("advisor-button", `advisor-button-${variant}`, className)}
    >
      {children}
    </Link>
  );
}

export function Card({
  title,
  children,
  className,
}: {
  title?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("advisor-card", className)}>
      {title && <h2 className="advisor-card-title">{title}</h2>}
      {children}
    </section>
  );
}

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

export { RadioGroup, SegmentedControl } from "./Choices";
export { Checkbox as Check };

export function Checkbox({
  children,
  checked,
  onChange,
  disabled = false,
}: {
  children: ReactNode;
  checked: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label className="advisor-check">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        disabled={disabled}
      />
      <span>{children}</span>
    </label>
  );
}

export function Progress({
  label,
  value,
  max,
}: {
  label: string;
  value: number;
  max: number;
}) {
  const id = useId();
  return (
    <div className="advisor-progress">
      <div>
        <strong id={id}>{label}</strong>
        <span>
          {value} / {max}학점
        </span>
      </div>
      <progress aria-labelledby={id} value={value} max={max} />
    </div>
  );
}

export function Notice({
  children,
  error = false,
}: {
  children: ReactNode;
  error?: boolean;
}) {
  return (
    <p
      className={cn("advisor-notice", error && "advisor-notice-error")}
      role={error ? "alert" : "status"}
    >
      {children}
    </p>
  );
}

export function EmptyState({ children }: { children: ReactNode }) {
  return <div className="advisor-empty">{children}</div>;
}
