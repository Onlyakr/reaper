import { Button as ButtonPrimitive } from "@base-ui/react/button";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

/**
 * DESIGN.md Motion: a button with a material sinks to 0.97 while pressed (not under Reduce Motion).
 * Flat variants (ghost, outline, link) keep the 1 px nudge, so rows and menus that use them do not scale.
 */
const PRESS_SCALE = "motion-safe:active:not-disabled:not-aria-disabled:scale-[0.97]";
const PRESS_NUDGE = "active:not-aria-[haspopup]:translate-y-px";

const buttonVariants = cva(
  "group/button inline-flex shrink-0 items-center justify-center rounded-control border border-transparent bg-clip-padding text-body font-medium whitespace-nowrap transition-all outline-none select-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:border-destructive/50 dark:aria-invalid:ring-destructive/40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: `chrome-fill font-semibold hover:brightness-105 active:brightness-95 ${PRESS_SCALE}`,
        secondary: `chrome-plate hover:brightness-110 active:brightness-95 ${PRESS_SCALE}`,
        /** The button that ends something: Kill, Force Quit, Quit N Apps. */
        end: `chrome-led font-semibold hover:brightness-110 active:brightness-95 ${PRESS_SCALE}`,
        /** Confirms an Elevation, which macOS follows with a password dialog. */
        warning: `bg-warning font-semibold text-bg hover:bg-warning/90 ${PRESS_SCALE}`,
        outline: `${PRESS_NUDGE} border-border bg-transparent hover:bg-hover aria-expanded:bg-hover`,
        ghost: `${PRESS_NUDGE} hover:bg-hover hover:text-fg aria-expanded:bg-hover aria-expanded:text-fg`,
        destructive: `${PRESS_NUDGE} bg-danger/10 text-danger hover:bg-danger/20`,
        link: `${PRESS_NUDGE} text-fg underline-offset-4 hover:underline`,
      },
      size: {
        default:
          "h-7.5 gap-1.5 px-3 has-data-[icon=inline-end]:pr-2.5 has-data-[icon=inline-start]:pl-2.5",
        /** Compact, for actions inside a row. `hit-area` keeps them 28 x 28 px to the pointer. */
        xs: "hit-area h-6.5 gap-1 px-2.5 text-caption has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2 [&_svg:not([class*='size-'])]:size-3.5",
        sm: "hit-area h-6.5 gap-1 px-2.5 has-data-[icon=inline-end]:pr-2 has-data-[icon=inline-start]:pl-2 [&_svg:not([class*='size-'])]:size-3.5",
        lg: "h-9 gap-1.5 px-4 has-data-[icon=inline-end]:pr-3 has-data-[icon=inline-start]:pl-3",
        icon: "size-7.5",
        "icon-xs": "hit-area size-6.5 [&_svg:not([class*='size-'])]:size-3.5",
        "icon-sm": "hit-area size-6.5",
        "icon-lg": "size-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function Button({
  className,
  variant = "default",
  size = "default",
  ...props
}: ButtonPrimitive.Props & VariantProps<typeof buttonVariants>) {
  return (
    <ButtonPrimitive
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
