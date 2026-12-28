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

export function Accordion({
  summary,
  open,
  onToggle,
  children,
}: {
  summary: ReactNode;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section className={cn("advisor-semester", open && "is-open")}>
      <button
        type="button"
        className="advisor-semester-toggle"
        onClick={onToggle}
        aria-expanded={open}
        aria-controls={id}
      >
        {summary}
        <span className="advisor-button advisor-button-secondary advisor-button-small">
          {open ? "접기" : "펼치기"}
        </span>
      </button>
      <div id={id} hidden={!open}>{open && children}</div>
    </section>
  );
}

const badgeColors = {
  required: "bg-primary-light text-primary-hover",
  completed: "bg-success-light text-success",
  ongoing: "bg-disabled text-muted",
};

export function Badge({
  variant,
  children,
}: {
  variant: keyof typeof badgeColors;
  children: ReactNode;
}) {
  return (
    <span className={cn("inline-flex rounded-[20px] px-3 py-1.5 text-[13px] font-bold", badgeColors[variant])}>
      {children}
    </span>
  );
}

export { ProgressBar as Progress };

export function ProgressBar({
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
          {value} / {max > 0 ? max : "미정"}학점
        </span>
      </div>
      {max > 0 && (
        <progress aria-labelledby={id} value={Math.max(0, Math.min(value, max))} max={max} />
      )}
    </div>
  );
}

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

export function Notice({ children, error = false }: { children: ReactNode; error?: boolean }) {
  return <Alert tone={error ? "error" : "success"}>{children}</Alert>;
}

export function Spinner({ label, size = "small" }: {
  label: string;
  size?: "small" | "medium";
}) {
  return (
    <span role="status" className="inline-flex items-center gap-2 text-[13px] text-muted">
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

export function EmptyState({ children }: { children: ReactNode }) {
  return <div className="advisor-empty">{children}</div>;
}
