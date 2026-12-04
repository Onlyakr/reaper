import { useEffect, useRef, useState } from "react";

import { AppWindow } from "./app-window";
import { Reveal, Words } from "./motion";
import { SCREEN_H, SCREEN_W, type Screen } from "./screens";

const FEATURES: { title: string; body: string; screen: Screen; alt: string }[] = [
  {
    title: "Clear your desk.",
    body: "Quit the Apps you are done with, one or several at once. Each can still ask you to save.",
    screen: "apps",
    alt: "Reaper's Apps tab: Figma, Music, Notes, Safari, Slack and Xcode, each with a Quit button.",
  },
  {
    title: "Free port 3000 in one click.",
    body: "Find the program holding a port and end it, after one clear question.",
    screen: "ports",
    alt: "Reaper's Ports tab: port 3000 held by node, with a Kill button on each row; launchd is Protected.",
  },
  {
    title: "See what slows your Mac.",
    body: "Sort by CPU or memory and Kill what runs away. What macOS needs stays protected.",
    screen: "processes",
    alt: "Reaper's Processes tab sorted by CPU: node at 38.5%, Figma, Xcode; WindowServer and kernel_task are Protected.",
  },
];

/**
 * Pinned storytelling: on wide screens the window stays put on the right while the steps scroll by
 * on the left, and it cross-fades to the screenshot of the step in the middle of the screen. On
 * phones each step simply shows its own screenshot.
 */
export function Features() {
  const [active, setActive] = useState(0);
  const steps = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(Number((entry.target as HTMLElement).dataset.step));
        }
      },
      { rootMargin: "-45% 0px -45% 0px" },
    );
    steps.current.forEach((el) => el && observer.observe(el));
    return () => observer.disconnect();
  }, []);

  return (
    <section
      id="features"
      aria-label="Features"
      className="mx-auto max-w-6xl scroll-mt-20 px-4 pt-32 sm:px-6 md:pt-40"
    >
      <div className="md:grid md:grid-cols-[1fr_minmax(0,440px)] md:gap-16 lg:gap-24">
        <div className="flex flex-col gap-24 md:gap-0">
          {FEATURES.map((f, i) => (
            <div
              key={f.screen}
              ref={(el) => {
                steps.current[i] = el;
              }}
              data-step={i}
              className="flex flex-col justify-center md:min-h-[78vh]"
            >
              <div
                className="transition-opacity duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] md:opacity-30 md:data-active:opacity-100"
                data-active={active === i || undefined}
              >
                <Words
                  as="h2"
                  text={f.title}
                  className="text-[clamp(30px,4.2vw,48px)] leading-[1.06] font-semibold tracking-[-0.03em] text-balance"
                />
                <Reveal delay={0.15}>
                  <p className="mt-4 max-w-md text-[17px] leading-relaxed text-pretty text-fg-muted">
                    {f.body}
                  </p>
                </Reveal>
              </div>
              <Reveal scale className="mx-auto mt-10 w-full max-w-[400px] md:hidden">
                <AppWindow screen={f.screen} alt={f.alt} />
              </Reveal>
            </div>
          ))}
        </div>
        <div className="hidden md:block">
          <div className="sticky top-[calc(50vh-min(40vh,293px)+28px)]">
            <Reveal scale>
              <PinnedWindow active={active} />
            </Reveal>
          </div>
        </div>
      </div>
    </section>
  );
}

/** The pinned window: every step's screenshot stacked, the active one shown. */
function PinnedWindow({ active }: { active: number }) {
  return (
    <div className="mx-auto w-full max-w-[min(440px,60vh)]">
      <div className="relative" style={{ aspectRatio: `${SCREEN_W} / ${SCREEN_H}` }}>
        {FEATURES.map((f, i) => (
          <div
            key={f.screen}
            aria-hidden={i !== active}
            className="absolute inset-0 transition-[opacity,transform,filter] duration-600 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none"
            style={{
              opacity: i === active ? 1 : 0,
              transform: i === active ? "none" : "scale(0.985)",
              filter: i === active ? "none" : "blur(4px)",
            }}
          >
            <AppWindow screen={f.screen} alt={i === active ? f.alt : ""} />
          </div>
        ))}
      </div>
    </div>
  );
}
