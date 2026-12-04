// React Bits Stepper (@react-bits/Stepper-TS-TW), cut down to what Welcome uses and restyled to
// the DESIGN.md tokens: dot indicator, a short slide between steps, our Buttons in the footer.
import {
  Children,
  isValidElement,
  useLayoutEffect,
  useRef,
  type ReactElement,
  type ReactNode,
  type Ref,
} from "react";
import { cn } from "@/lib/utils";

import { BackIcon, Icon, NextIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { announce } from "@/lib/announce";

export interface StepProps {
  /** Read out with the step number: "Step 1 of 2: What Reaper does". */
  title: string;
  children?: ReactNode;
}

export function Step({ children }: StepProps) {
  return <>{children}</>;
}

/** DESIGN.md Motion: short and functional. */
const SLIDE_PX = 12;
const SLIDE_MS = 150;

function reducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function Stepper({
  step,
  onStepChange,
  onComplete,
  completeLabel,
  primaryRef,
  className,
  children,
}: {
  /** 1-based. */
  step: number;
  onStepChange: (step: number) => void;
  onComplete: () => void;
  completeLabel: string;
  /** The Next / complete button, so a caller can start focus there. */
  primaryRef?: Ref<HTMLButtonElement>;
  className?: string;
  children: ReactNode;
}) {
  const steps = Children.toArray(children).filter(isValidElement) as ReactElement<StepProps>[];
  const total = steps.length;
  const current = Math.min(Math.max(step, 1), total);
  const isLast = current === total;
  const label = (number: number) => `Step ${number} of ${total}: ${steps[number - 1].props.title}`;

  const goTo = (number: number) => {
    announce(label(number));
    onStepChange(number);
  };

  const paneRef = useRef<HTMLDivElement>(null);
  const previous = useRef(current);

  useLayoutEffect(() => {
    const from = previous.current;
    previous.current = current;
    const pane = paneRef.current;
    if (!pane || from === current || typeof pane.animate !== "function" || reducedMotion()) return;
    const direction = current > from ? 1 : -1;
    pane.animate(
      [
        { opacity: 0, transform: `translateX(${direction * SLIDE_PX}px)` },
        { opacity: 1, transform: "none" },
      ],
      { duration: SLIDE_MS, easing: "ease-out" },
    );
  }, [current]);

  return (
    <div className={cn("flex min-h-0 flex-col", className)}>
      <div
        key={current}
        ref={paneRef}
        role="group"
        aria-roledescription="step"
        aria-label={label(current)}
        className="min-h-0 flex-1 overflow-y-auto px-6 pt-4 pb-6"
      >
        {steps[current - 1]}
      </div>
      <div className="flex shrink-0 items-center gap-3 px-4 pt-2 pb-4">
        <Button
          variant="secondary"
          className={cn(current === 1 && "invisible")}
          aria-hidden={current === 1 ? true : undefined}
          tabIndex={current === 1 ? -1 : undefined}
          onClick={() => goTo(current - 1)}
        >
          <Icon icon={BackIcon} strokeWidth={2} data-icon="inline-start" />
          Back
        </Button>
        <div className="flex flex-1 justify-center gap-0.5">
          {steps.map((_, index) => {
            const number = index + 1;
            const active = number === current;
            return (
              <button
                key={number}
                type="button"
                aria-label={label(number)}
                aria-current={active ? "step" : undefined}
                disabled={active}
                onClick={() => goTo(number)}
                className="group/dot grid size-7 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span
                  className={cn(
                    "size-1.5 rounded-full transition-[background-color,transform] duration-150 ease-out motion-reduce:transition-none",
                    active ? "scale-125 bg-fg" : "bg-fg-subtle group-hover/dot:bg-fg-muted",
                  )}
                />
              </button>
            );
          })}
        </div>
        <Button ref={primaryRef} onClick={() => (isLast ? onComplete() : goTo(current + 1))}>
          {isLast ? completeLabel : "Next"}
          {!isLast && <Icon icon={NextIcon} strokeWidth={2} data-icon="inline-end" />}
        </Button>
      </div>
    </div>
  );
}
