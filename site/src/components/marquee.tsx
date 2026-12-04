const POINTS = [
  "Safe by design",
  "Kill as admin",
  "Keyboard first",
  "Accessible",
  "Updates itself",
];

/**
 * The points as one slow strip. It pauses under the pointer and stands still, wrapped, under
 * Reduce Motion (index.css). Two copies make the loop seamless; the second is hidden from
 * VoiceOver.
 */
export function Marquee() {
  return (
    <section aria-label="Highlights" className="mt-32 border-y border-white/6 sm:mt-44">
      <div className="marquee group relative overflow-hidden py-6 [mask-image:linear-gradient(90deg,transparent,#000_12%,#000_88%,transparent)]">
        <div className="marquee-track flex w-max group-hover:[animation-play-state:paused]">
          {[0, 1].map((copy) => (
            <ul
              key={copy}
              aria-hidden={copy === 1 || undefined}
              className="marquee-copy flex shrink-0 items-center"
            >
              {POINTS.map((p) => (
                <li
                  key={p}
                  className="flex items-center text-[clamp(20px,2.6vw,30px)] font-semibold tracking-[-0.02em] whitespace-nowrap text-fg-muted"
                >
                  <span className="px-8 sm:px-12">{p}</span>
                  <span aria-hidden className="size-1.5 rounded-full bg-fg-subtle/60" />
                </li>
              ))}
            </ul>
          ))}
        </div>
      </div>
    </section>
  );
}
