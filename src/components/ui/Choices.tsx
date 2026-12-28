import { useId } from "react";
import { cn } from "@/lib/cn";

type ChoiceProps<T extends string> = {
  label: string;
  name?: string;
  value: T;
  options: readonly { value: T; label: string; disabled?: boolean }[];
  onChange: (value: T) => void;
};

function Choices<T extends string>({
  label, name, value, options, onChange, segmented,
}: ChoiceProps<T> & { segmented: boolean }) {
  const id = useId();
  return (
    <fieldset className={cn("flex w-fit max-w-full flex-wrap items-center",
      segmented ? "gap-1 rounded-[10px] border border-line bg-white p-1" : "gap-4"
    )}>
      <legend className="sr-only">{label}</legend>
      {options.map((item) => (
        <label key={item.value} className={cn("flex items-center gap-2 text-sm text-heading",
          item.disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"
        )}>
          <input
            type="radio"
            name={name ?? id}
            className={segmented ? "peer sr-only" : "size-[18px] accent-primary"}
            value={item.value}
            disabled={item.disabled}
            checked={value === item.value}
            onChange={() => onChange(item.value)}
          />
          <span className={segmented
            ? "rounded-lg p-2 text-[13px] font-bold text-muted peer-checked:bg-primary peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-heading"
            : undefined}>
            {item.label}
          </span>
        </label>
      ))}
    </fieldset>
  );
}

export function RadioGroup<T extends string>(props: ChoiceProps<T>) {
  return <Choices {...props} segmented={false} />;
}

export function SegmentedControl<T extends string>(props: ChoiceProps<T>) {
  return <Choices {...props} segmented />;
}
