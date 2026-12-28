import { RadioGroup, type ChoiceProps } from "./RadioGroup";

export function SegmentedControl<T extends string>(props: ChoiceProps<T>) {
  return <RadioGroup {...props} segmented />;
}
