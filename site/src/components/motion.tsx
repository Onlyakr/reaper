import Lenis from "lenis";
import { motion, useReducedMotion, type Variants } from "motion/react";
import { useEffect, type ElementType, type ReactNode } from "react";

/**
 * The one motion language of the site: a soft expo-out that settles like a spring, 400-700 ms.
 * Only transform, opacity and a short blur move. Under Reduce Motion everything shows at once.
 */
export const EASE = [0.22, 1, 0.36, 1] as const;
export const DURATION = 0.6;

/** Lenis smooths wheel scrolling (native scroll underneath, so sticky and anchors still work). */
export function useSmoothScroll() {
  const reduce = useReducedMotion();
  useEffect(() => {
    if (reduce) return;
    const lenis = new Lenis({ autoRaf: true, anchors: true, lerp: 0.12 });
    return () => lenis.destroy();
  }, [reduce]);
}

const word: Variants = {
  hidden: { opacity: 0, y: 12, filter: "blur(8px)" },
  shown: { opacity: 1, y: 0, filter: "blur(0px)", transition: { duration: 0.7, ease: EASE } },
};

/**
 * Text that comes in word by word: on load (`onLoad`) for the hero, else the first time it scrolls
 * into view. Screen readers get the sentence whole.
 */
export function Words({
  text,
  as = "span",
  className,
  id,
  onLoad = false,
  delay = 0,
}: {
  text: string;
  as?: "h1" | "h2" | "h3" | "p" | "span";
  className?: string;
  id?: string;
  onLoad?: boolean;
  delay?: number;
}) {
  const reduce = useReducedMotion();
  const Tag = as as ElementType;
  if (reduce) {
    return (
      <Tag id={id} className={className}>
        {text}
      </Tag>
    );
  }
  const MotionTag = motion[as];
  const trigger = onLoad
    ? { animate: "shown" }
    : { whileInView: "shown", viewport: { once: true, margin: "0px 0px -12% 0px" } };
  return (
    <MotionTag
      id={id}
      className={className}
      aria-label={text}
      initial="hidden"
      {...trigger}
      transition={{ staggerChildren: 0.06, delayChildren: delay }}
    >
      {text.split(" ").map((w, i, all) => (
        <span key={i} aria-hidden>
          <motion.span variants={word} className="inline-block will-change-transform">
            {w}
          </motion.span>
          {i < all.length - 1 && " "}
        </span>
      ))}
    </MotionTag>
  );
}

/** A block that eases in once: up a little, from a slight scale and blur. */
export function Reveal({
  children,
  className,
  delay = 0,
  onLoad = false,
  scale = false,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  onLoad?: boolean;
  /** Images come in from 0.98 with a blur; text only rises. */
  scale?: boolean;
}) {
  const reduce = useReducedMotion();
  if (reduce) return <div className={className}>{children}</div>;
  const hidden = scale
    ? { opacity: 0, scale: 0.98, filter: "blur(6px)" }
    : { opacity: 0, y: 12, filter: "blur(4px)" };
  const shown = { opacity: 1, scale: 1, y: 0, filter: "blur(0px)" };
  const trigger = onLoad
    ? { animate: shown }
    : { whileInView: shown, viewport: { once: true, margin: "0px 0px -10% 0px" } };
  return (
    <motion.div
      className={className}
      initial={hidden}
      {...trigger}
      transition={{ duration: scale ? 0.7 : 0.5, ease: EASE, delay }}
    >
      {children}
    </motion.div>
  );
}
