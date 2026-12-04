import Counter from "./counter";

/**
 * A number that rolls to each new value. Reduce Motion makes it change at once. `roll={false}`
 * prints it as plain text, for lists too long to animate every row. The digits are tabular, so a
 * column keeps its width as they change.
 */
export function RollingNumber({
  value,
  decimals = 0,
  suffix,
  roll = true,
}: {
  value: number;
  decimals?: number;
  suffix?: string;
  roll?: boolean;
}) {
  if (!roll) {
    return (
      <span className="tabular-nums">
        {value.toFixed(decimals)}
        {suffix}
      </span>
    );
  }
  return (
    <Counter
      value={value}
      decimals={decimals}
      format={{ useGrouping: false }}
      suffix={suffix}
      fontSize="inherit"
      duration={0.3}
      bounce={0}
      stagger={0.02}
      fade={0.15}
      intro={false}
      motionBlur={false}
    />
  );
}
