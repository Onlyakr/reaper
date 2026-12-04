import type { CSSProperties } from "react";

import { SCREEN_H, SCREEN_W, screenSrc, type Screen } from "./screens";

/*
 * A screenshot in a macOS window frame. The capture is the webview only, so the frame adds what
 * macOS draws: rounded corners, the hairline rim, the shadow and the traffic lights, which sit in
 * the app's 48 px header at x 18 (tauri.conf.json). Sizes scale with the window through --u, one
 * point of the 480 pt wide app.
 */
export function AppWindow({
  screen,
  alt,
  eager = false,
  className = "",
}: {
  screen: Screen;
  alt: string;
  eager?: boolean;
  className?: string;
}) {
  return (
    <div className={`@container ${className}`}>
      <div
        className="relative overflow-hidden bg-ink"
        style={
          {
            "--u": `calc(100cqw / ${SCREEN_W})`,
            borderRadius: "calc(var(--u) * 12)",
            boxShadow:
              "inset 0 0 0 1px rgb(255 255 255 / 0.12), 0 0 0 1px rgb(0 0 0 / 0.8), 0 30px 80px rgb(0 0 0 / 0.7), 0 10px 24px rgb(0 0 0 / 0.5)",
          } as CSSProperties
        }
      >
        <img
          src={screenSrc(screen)}
          alt={alt}
          width={SCREEN_W * 2}
          height={SCREEN_H * 2}
          loading={eager ? "eager" : "lazy"}
          fetchPriority={eager ? "high" : "auto"}
          decoding="async"
          className="block h-auto w-full"
        />
        <TrafficLights />
        {/* The rim sits over the image so the hairline reads on the dark header too. */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            borderRadius: "inherit",
            boxShadow: "inset 0 0 0 1px rgb(255 255 255 / 0.12)",
          }}
        />
      </div>
    </div>
  );
}

const LIGHTS = ["#ff5f57", "#febc2e", "#28c840"];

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

/**
 * A slice of a screenshot, from y0 to y1 in app points, on an Ink card: a close-up for the steps.
 * The image keeps its full width, so the slice is the same scale as the window above it.
 */
export function ScreenCrop({
  screen,
  alt,
  y0,
  y1,
}: {
  screen: Screen;
  alt: string;
  y0: number;
  y1: number;
}) {
  return (
    <div
      className="relative overflow-hidden rounded-dialog bg-ink"
      style={{
        aspectRatio: `${SCREEN_W} / ${y1 - y0}`,
        boxShadow:
          "inset 0 0 0 1px rgb(255 255 255 / 0.12), 0 0 0 1px rgb(0 0 0 / 0.8), 0 20px 50px rgb(0 0 0 / 0.55)",
      }}
    >
      <img
        src={screenSrc(screen)}
        alt={alt}
        width={SCREEN_W * 2}
        height={SCREEN_H * 2}
        loading="lazy"
        decoding="async"
        className="absolute left-0 block h-auto w-full"
        style={{ top: `${(-y0 / (y1 - y0)) * 100}%` }}
      />
      <span
        aria-hidden
        className="pointer-events-none absolute inset-0 rounded-dialog"
        style={{ boxShadow: "inset 0 0 0 1px rgb(255 255 255 / 0.12)" }}
      />
    </div>
  );
}
