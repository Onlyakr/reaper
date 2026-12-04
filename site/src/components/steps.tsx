import {
  motion,
  useReducedMotion,
  useMotionValue,
  useScroll,
  useSpring,
  type MotionValue,
} from "motion/react";
import { useRef, type ReactNode } from "react";

import { ScreenCrop } from "./app-window";
import { Reveal, Words } from "./motion";

const STEPS: { n: string; title: string; body: string; crop: ReactNode }[] = [
  {
    n: "01",
    title: "Find it",
    body: "Type 3000. Reaper shows who holds it.",
    crop: (
      <ScreenCrop
        screen="palette"
        y0={68}
        y1={250}
        alt="The command palette with 3000 typed: node, PID 4821, on port 3000."
      />
    ),
  },
  {
    n: "02",
    title: "Check it",
    body: "One clear question. Cancel is the default.",
    crop: (
      <ScreenCrop
        screen="confirm"
        y0={228}
        y1={412}
        alt="Kill node (PID 4821)? It gets SIGTERM, then SIGKILL after 3 seconds. Cancel or Kill."
      />
    ),
  },
  {
    n: "03",
    title: "It's gone",
    body: "The row shows Ended. The port is free.",
    crop: (
      <ScreenCrop
        screen="ended"
        y0={190}
        y1={360}
        alt="The port 3000 row now reads Ended with a green check."
      />
    ),
  },
];

/** The three steps, joined by a line that draws itself as the section scrolls through. */
export function Steps() {
  const ref = useRef<HTMLOListElement>(null);
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 0.85", "end 0.55"] });
  const drawn = useSpring(scrollYProgress, { stiffness: 140, damping: 30, restDelta: 0.001 });
  const full = useMotionValue(1);
  const pathLength = reduce ? full : drawn;

  return (
    <section
      aria-labelledby="steps-title"
      className="mx-auto max-w-6xl px-4 pt-32 sm:px-6 sm:pt-44"
    >
      <Words
        as="h2"
        id="steps-title"
        text="Port 3000 is stuck. Three steps."
        className="text-[clamp(30px,4.2vw,48px)] leading-[1.06] font-semibold tracking-[-0.03em] text-balance"
      />
      <ol
        ref={ref}
        className="relative mt-12 grid gap-12 pl-10 md:grid-cols-3 md:gap-8 md:pt-12 md:pl-0"
      >
        {/* Desktop: across the top, through each number. Phones: down the left edge. */}
        <Line
          pathLength={pathLength}
          className="top-[9px] left-0 hidden h-px w-full md:block"
          across
        />
        <Line pathLength={pathLength} className="top-0 left-[7px] h-full w-px md:hidden" />
        {STEPS.map((s, i) => (
          <li key={s.n} className="relative">
            <span
              aria-hidden
              className="absolute top-[3px] -left-10 size-3.5 rounded-full border border-white/25 bg-page md:-top-[45px] md:left-0"
            />
            <Reveal delay={i * 0.08}>
              <span className="font-mono text-[13px] text-fg-subtle tabular-nums">{s.n}</span>
              <h3 className="mt-1 text-xl font-semibold tracking-[-0.01em]">{s.title}</h3>
              <p className="mt-1.5 mb-5 text-[15px] leading-relaxed text-fg-muted">{s.body}</p>
            </Reveal>
            <Reveal scale delay={0.1 + i * 0.08}>
              {s.crop}
            </Reveal>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Line({
  pathLength,
  className,
  across = false,
}: {
  pathLength: MotionValue<number>;
  className: string;
  across?: boolean;
}) {
  const end = across ? { x2: "100%", y2: "0.5" } : { x2: "0.5", y2: "100%" };
  const start = across ? { x1: "0", y1: "0.5" } : { x1: "0.5", y1: "0" };
  return (
    <svg aria-hidden className={`pointer-events-none absolute overflow-visible ${className}`}>
      <line {...start} {...end} stroke="rgb(255 255 255 / 0.08)" />
      <motion.line {...start} {...end} stroke="rgb(235 235 245 / 0.7)" style={{ pathLength }} />
    </svg>
  );
}
