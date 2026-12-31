import { useId } from "react";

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
        <progress
          aria-labelledby={id}
          value={Math.max(0, Math.min(value, max))}
          max={max}
        />
      )}
    </div>
  );
}
