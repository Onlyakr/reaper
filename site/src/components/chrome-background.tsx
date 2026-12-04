import { useEffect, useState } from "react";

import LiquidChrome from "./liquid-chrome";

const reduceQuery = "(prefers-reduced-motion: reduce)";

function canAnimate(): boolean {
  if (window.matchMedia(reduceQuery).matches) return false;
  try {
    return Boolean(document.createElement("canvas").getContext("webgl2"));
  } catch {
    return false;
  }
}

/**
 * The hero's moving chrome: greyscale, slow and calm, dimmed by an Ink veil so the headline reads.
 * Under Reduce Motion or without WebGL 2 it is a still frame of the same chrome (hero-chrome.webp).
 */
export function ChromeBackground() {
  const [live, setLive] = useState(false);

  useEffect(() => {
    const media = window.matchMedia(reduceQuery);
    const update = () => setLive(canAnimate());
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  return (
    <div
      aria-hidden
      data-chrome
      className="pointer-events-none absolute inset-x-0 top-0 h-[min(100svh,960px)] overflow-hidden bg-page"
    >
      {live ? (
        <LiquidChrome
          color="#c9c9cf"
          speed={0.08}
          amplitude={0.32}
          frequencyX={2.4}
          frequencyY={2.2}
          detail={3}
          thickness={1.2}
          roughness={0.22}
          exposure={0.7}
          tilt={0.5}
          interactive={false}
          maxDevicePixelRatio={1.5}
        />
      ) : (
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{ backgroundImage: "url(/hero-chrome.webp)" }}
        />
      )}
      {/* The veil: darkest behind the headline, then fading into the page below the hero. */}
      <div
        data-veil
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(70% 55% at 50% 32%, rgb(9 9 10 / 0.88), rgb(9 9 10 / 0.62) 60%, rgb(9 9 10 / 0.5) 80%), linear-gradient(180deg, rgb(9 9 10 / 0.35) 0%, rgb(9 9 10 / 0.2) 30%, rgb(9 9 10 / 0.75) 60%, #09090a 85%)",
        }}
      />
    </div>
  );
}
