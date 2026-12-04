import { useEffect, useState, type ReactNode } from "react";

import { DOWNLOAD, ISSUES, LICENSE, PRERELEASE, RELEASE, RELEASES, REPO, VERSION } from "../links";
import { Mark } from "./mark";
import { useSmoothScroll } from "./motion";

/** The frame both pages share: sticky nav, the page, the link row and the reveal footer. */
export function Page({ children }: { children: ReactNode }) {
  useSmoothScroll();
  return (
    <>
      {/* The page lifts off the wordmark like a curtain at the very end (RevealFooter). */}
      <div className="relative z-10 overflow-clip rounded-b-[28px] bg-page shadow-[0_40px_80px_rgb(0_0_0/0.9)]">
        <Nav />
        {children}
        <LinkFooter />
      </div>
      <RevealFooter />
    </>
  );
}

export function Button({
  href,
  kind,
  size = "md",
  children,
}: {
  href: string;
  kind: "led" | "plate";
  size?: "sm" | "md";
  children: ReactNode;
}) {
  const sizes =
    size === "sm" ? "h-8 rounded-control px-3 text-[13px]" : "h-11 rounded-[9px] px-5 text-[15px]";
  return (
    <a
      href={href}
      className={`press inline-flex items-center justify-center gap-2 font-semibold whitespace-nowrap ${sizes} ${kind === "led" ? "chrome-led" : "chrome-plate"}`}
    >
      {children}
    </a>
  );
}

export function GitHubIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden className={className} fill="currentColor">
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
    </svg>
  );
}

/** Sticky; once the page scrolls it becomes a slightly raised bar. */
function Nav() {
  const [raised, setRaised] = useState(false);
  useEffect(() => {
    const update = () => setRaised(window.scrollY > 8);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);
  return (
    <div className="sticky top-0 z-50 px-2 pt-2 sm:px-3">
      <nav
        aria-label="Main"
        data-raised={raised || undefined}
        className="mx-auto flex h-12 max-w-6xl items-center gap-5 rounded-[14px] border border-transparent px-3 text-sm text-fg-muted transition-[background-color,border-color,box-shadow,backdrop-filter] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] data-raised:border-white/8 data-raised:bg-[rgb(17_17_19/0.72)] data-raised:shadow-[0_8px_30px_rgb(0_0_0/0.45),inset_0_1px_0_rgb(255_255_255/0.06)] data-raised:backdrop-blur-xl sm:gap-6 sm:px-4"
      >
        <a href="/" className="mr-auto flex items-center gap-2 text-[15px] font-semibold text-fg">
          <Mark className="size-[18px]" />
          Reaper
        </a>
        <a href="/#features" className="hidden hover:text-fg sm:inline">
          Features
        </a>
        <a href="/install/" className="hidden hover:text-fg sm:inline">
          Install
        </a>
        <a href={REPO} className="flex items-center gap-1.5 hover:text-fg">
          <GitHubIcon className="size-4" />
          <span className="max-[359px]:sr-only">GitHub</span>
        </a>
        <Button href={DOWNLOAD} kind="led" size="sm">
          Download
        </Button>
      </nav>
    </div>
  );
}

function LinkFooter() {
  return (
    <footer className="mx-auto mt-32 flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-3 border-t border-white/6 px-4 py-8 text-[13px] text-fg-subtle sm:mt-44 sm:px-6">
      <span className="mr-auto flex items-center gap-2 font-semibold text-fg-muted">
        <Mark className="size-4" />
        Reaper
      </span>
      <a href={PRERELEASE ? RELEASE : RELEASES} className="hover:text-fg">
        v{VERSION}
        {PRERELEASE && " pre-release"}
      </a>
      <a href="/install/" className="hover:text-fg">
        Install
      </a>
      <a href={ISSUES} className="hover:text-fg">
        Report an issue
      </a>
      <a href={LICENSE} className="hover:text-fg">
        MIT License
      </a>
    </footer>
  );
}

/** Variant A: a giant dark wordmark behind the page, revealed as the page scrolls off it (CSS sticky). */
function RevealFooter() {
  return (
    <div
      aria-hidden
      className="sticky bottom-0 z-0 flex h-[clamp(160px,30vw,420px)] items-end justify-center overflow-hidden bg-[#050506]"
    >
      <span className="-mb-[0.04em] bg-linear-to-b from-[#34343a] to-[#0e0e10] to-90% bg-clip-text pr-[0.04em] text-[clamp(110px,25vw,380px)] leading-none font-extrabold tracking-[-0.06em] text-transparent select-none">
        Reaper
      </span>
    </div>
  );
}
