import { motion, useReducedMotion, useScroll, useTransform } from "motion/react";
import { useEffect, useRef, useState, type CSSProperties, type RefObject } from "react";

import { EASE } from "./motion";

/*
 * The hero's live demo: the real Reaper UI on demo data (public/demo/, built by
 * scripts/screenshots/build-demo.mjs) in a macOS window, playing a scripted tour by itself. It is
 * an iframe nobody can touch or focus; the page starts it when it is on screen and pauses it when
 * it is not. Under Reduce Motion, and until the demo has loaded, it is a still of its first frame.
 */

/** The demo's own viewport in CSS px: a wide window on desktop, the app's portrait size on phones. */
const WIDE = { w: 880, h: 560, poster: "/screens/hero-demo.webp" };
const NARROW = { w: 440, h: 600, poster: "/screens/hero-demo-narrow.webp" };
const NARROW_BELOW = 640;

const SITE = "reaper-site";
const DEMO = "reaper-demo";

export function LiveDemo() {
  const reduce = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [width, setWidth] = useState(0);
  const [load, setLoad] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Load the demo (about 270 kB) after the page itself, never under Reduce Motion.
  useEffect(() => {
    if (reduce) return;
    const start = () => setLoad(true);
    if (document.readyState === "complete") start();
    else window.addEventListener("load", start, { once: true });
    return () => window.removeEventListener("load", start);
  }, [reduce]);

  usePlayWhenVisible(box, frame, ready, setReady);
  useKeepFocusOut(frame);

  const size = width > 0 && width < NARROW_BELOW ? NARROW : WIDE;
  const scale = width > 0 ? width / size.w : 1;

  // Tilted back and a little small below the fold; flat and full size as it scrolls up.
  const { scrollYProgress } = useScroll({ target: box, offset: ["start end", "start 0.18"] });
  const rotateX = useTransform(scrollYProgress, [0.3, 1], [12, 0]);
  const scaleMv = useTransform(scrollYProgress, [0.3, 1], [0.92, 1]);
  const y = useTransform(scrollYProgress, [0.3, 1], [40, 0]);

  return (
    <div className="relative" style={{ perspective: "1400px" }}>
      <motion.div
        style={reduce ? undefined : { rotateX, scale: scaleMv, y, transformOrigin: "50% 100%" }}
        className="will-change-transform"
      >
        <div
          ref={box}
          className="relative overflow-hidden bg-ink"
          style={
            {
              aspectRatio: `${size.w} / ${size.h}`,
              "--u": `${scale}px`,
              borderRadius: "calc(var(--u) * 12)",
              boxShadow:
                "0 0 0 1px rgb(0 0 0 / 0.8), 0 50px 120px rgb(0 0 0 / 0.75), 0 14px 32px rgb(0 0 0 / 0.5)",
            } as CSSProperties
          }
        >
          <img
            src={size.poster}
            alt=""
            width={size.w * 2}
            height={size.h * 2}
            fetchPriority="high"
            decoding="async"
            className="absolute inset-0 block size-full transition-opacity duration-700"
            style={{ opacity: ready ? 0 : 1 }}
          />
          {load && width > 0 && (
            <iframe
              ref={frame}
              src="/demo/"
              title="Reaper demo"
              aria-hidden
              tabIndex={-1}
              loading="eager"
              className="pointer-events-none absolute top-0 left-0 origin-top-left border-0 transition-opacity duration-700"
              style={{
                width: size.w,
                height: size.h,
                transform: `scale(${scale})`,
                opacity: ready ? 1 : 0,
                colorScheme: "dark",
              }}
            />
          )}
          <TrafficLights />
          <span
            aria-hidden
            className="pointer-events-none absolute inset-0"
            style={{
              borderRadius: "inherit",
              boxShadow: "inset 0 0 0 1px rgb(255 255 255 / 0.12)",
            }}
          />
        </div>
      </motion.div>
      <p className="sr-only">
        A short looping demo of Reaper: typing 3000 finds node on port 3000, Kill asks first, then
        the row shows Ended; then two Apps are selected and quit together.
      </p>
    </div>
  );
}

/** Plays the tour only while the window is on screen and the tab is visible. */
function usePlayWhenVisible(
  box: RefObject<HTMLDivElement | null>,
  frame: RefObject<HTMLIFrameElement | null>,
  ready: boolean,
  setReady: (ready: boolean) => void,
) {
  const onScreen = useRef(false);

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== location.origin || event.data?.source !== DEMO) return;
      if (event.source === frame.current?.contentWindow && event.data.ready) setReady(true);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [frame, setReady]);

  useEffect(() => {
    const el = box.current;
    if (!el || !ready) return;
    const post = () =>
      frame.current?.contentWindow?.postMessage(
        { source: SITE, play: onScreen.current && !document.hidden },
        location.origin,
      );
    const observer = new IntersectionObserver(([entry]) => {
      onScreen.current = entry.isIntersecting;
      post();
    });
    observer.observe(el);
    document.addEventListener("visibilitychange", post);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", post);
    };
  }, [box, frame, ready]);
}

/**
 * The demo's UI focuses its own controls as it plays (the search field, a menu, a dialog). In an
 * iframe that would pull the page's keyboard focus into it, so focus goes straight back to where it
 * was: keys keep scrolling the page and never reach the demo.
 */
function useKeepFocusOut(frame: RefObject<HTMLIFrameElement | null>) {
  useEffect(() => {
    let last: HTMLElement | null = null;
    const onFocusIn = (event: FocusEvent) => {
      if (event.target !== frame.current) last = event.target as HTMLElement;
    };
    const onBlur = () =>
      setTimeout(() => {
        if (document.activeElement !== frame.current) return;
        if (last?.isConnected) last.focus({ preventScroll: true });
        else {
          frame.current?.blur();
          window.focus();
        }
      }, 0);
    document.addEventListener("focusin", onFocusIn);
    window.addEventListener("blur", onBlur);
    return () => {
      document.removeEventListener("focusin", onFocusIn);
      window.removeEventListener("blur", onBlur);
    };
  }, [frame]);
}

const LIGHTS = ["#ff5f57", "#febc2e", "#28c840"];

/** macOS draws these over the app's 48 pt header, at x 18 (tauri.conf.json). */
function TrafficLights() {
  return (
    <span
      aria-hidden
      className="absolute flex"
      style={{
        left: "calc(var(--u) * 18)",
        top: "calc(var(--u) * 18)",
        gap: "calc(var(--u) * 8)",
      }}
    >
      {LIGHTS.map((c) => (
        <span
          key={c}
          className="block rounded-full"
          style={{
            width: "calc(var(--u) * 12)",
            height: "calc(var(--u) * 12)",
            background: c,
            boxShadow: "inset 0 0 0 0.5px rgb(0 0 0 / 0.25)",
          }}
        />
      ))}
    </span>
  );
}

/** "try ⌥⌘K from anywhere": a hand-written note with an arrow that draws itself once. */
export function Annotation() {
  const reduce = useReducedMotion();
  const draw = reduce
    ? {}
    : {
        initial: { pathLength: 0, opacity: 0 },
        animate: { pathLength: 1, opacity: 1 },
      };
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute -top-16 right-[4%] hidden items-start gap-1 text-fg-muted lg:flex"
    >
      <motion.svg width="74" height="58" viewBox="0 0 74 58" fill="none" className="mt-5">
        <motion.path
          d="M70 6 C 46 4, 22 12, 14 44"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          {...draw}
          transition={{ duration: 0.9, ease: EASE, delay: 1.4 }}
        />
        <motion.path
          d="M6 36 L 14 46 L 22 37"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          {...draw}
          transition={{ duration: 0.35, ease: EASE, delay: 2.2 }}
        />
      </motion.svg>
      <motion.span
        className="font-hand -rotate-3 text-[22px] leading-none whitespace-nowrap"
        initial={reduce ? false : { opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6, ease: EASE, delay: 1.2 }}
      >
        try ⌥⌘K from anywhere
      </motion.span>
    </div>
  );
}
