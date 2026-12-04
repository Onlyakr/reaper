import { Radio } from "@base-ui/react/radio";
import { RadioGroup } from "@base-ui/react/radio-group";
import { cn } from "@/lib/utils";

/**
 * A macOS segmented control: one choice of a few, as a radio group. Tab enters it once, the arrow
 * keys change the choice. Each segment is 26 px with a 28 px hit area.
 */
export function SegmentedControl<V extends string>({
  value,
  onValueChange,
  options,
  disabled,
  className,
  ...labelling
}: {
  value: V;
  onValueChange: (value: V) => void;
  options: readonly { value: V; label: string }[];
  disabled?: boolean;
  className?: string;
} & ({ "aria-label": string } | { "aria-labelledby": string })) {
  return (
    <RadioGroup
      {...labelling}
      value={value}
      disabled={disabled}
      onValueChange={(next: V) => onValueChange(next)}
      className={cn(
        "inline-flex rounded-control bg-muted p-0.5 data-disabled:opacity-50",
        className,
      )}
    >
      {options.map((option) => (
        <Radio.Root
          key={option.value}
          value={option.value}
          className="hit-area inline-flex h-6.5 items-center rounded-[5px] px-2.5 text-caption font-medium text-fg-muted outline-none hover:text-fg focus-visible:ring-2 focus-visible:ring-ring data-checked:chrome-plate"
        >
          {option.label}
        </Radio.Root>
      ))}
    </RadioGroup>
  );
}
