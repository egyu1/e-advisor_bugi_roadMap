import { useId, type ReactNode } from "react";
import { cn } from "@/lib/cn";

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
      <div id={id} hidden={!open}>
        {open && children}
      </div>
    </section>
  );
}
