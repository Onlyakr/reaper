import type { ReactNode } from "react";

import { AppWindow, ScreenCrop } from "./components/app-window";
import { ChromeBackground } from "./components/chrome-background";
import { Mark } from "./components/mark";
import { useReveal } from "./components/reveal";
import type { Screen } from "./components/screens";
import {
  CHECKSUM,
  DOWNLOAD,
  ISSUES,
  LICENSE,
  PRERELEASE,
  RELEASE,
  RELEASES,
  REPO,
  VERSION,
} from "./links";

export function App() {
  useReveal();
  return (
    <>
      {/* The page lifts off the wordmark like a curtain at the very end (RevealFooter). */}
      <div className="relative z-10 overflow-hidden rounded-b-[28px] bg-page shadow-[0_40px_80px_rgb(0_0_0/0.9)]">
        <Hero />
        <main>
          <Features />
          <Steps />
          <Points />
          <Install />
          <ClosingCta />
        </main>
        <LinkFooter />
      </div>
      <RevealFooter />
    </>
  );
}

function Button({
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

function Nav() {
  return (
    <nav
      aria-label="Main"
      className="relative z-10 mx-auto flex max-w-6xl items-center gap-5 px-4 py-4 text-sm text-fg-muted sm:gap-6 sm:px-6"
    >
      <a href="#top" className="mr-auto flex items-center gap-2 text-[15px] font-semibold text-fg">
        <Mark className="size-[18px]" />
        Reaper
      </a>
      <a href="#features" className="hidden hover:text-fg sm:inline">
        Features
      </a>
      <a href="#install" className="hidden hover:text-fg sm:inline">
        Install
      </a>
      <a href={REPO} className="hover:text-fg">
        GitHub
      </a>
      <Button href={DOWNLOAD} kind="led" size="sm">
        Download
      </Button>
    </nav>
  );
}

function Hero() {
  return (
    <header id="top" className="relative">
      <ChromeBackground />
      <Nav />
      <div className="relative z-10 mx-auto max-w-6xl px-4 pt-14 text-center sm:px-6 sm:pt-20">
        <h1 className="mx-auto max-w-3xl text-[clamp(44px,9vw,84px)] leading-[1.02] font-semibold tracking-[-0.035em] text-balance">
          End anything on your Mac.
        </h1>
        <p className="mx-auto mt-5 max-w-md text-[17px] leading-relaxed text-pretty text-fg-muted">
          Quit Apps, free a stuck port and kill runaway Processes, from one calm window.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button href={DOWNLOAD} kind="led">
            Download for macOS
          </Button>
          <Button href={REPO} kind="plate">
            View on GitHub
          </Button>
        </div>
        <p className="mt-4 text-[13px] text-fg-subtle">
          Free and open source · macOS 13 or later
          {PRERELEASE && (
            <>
              <br />
              <a
                href={RELEASE}
                className="underline decoration-fg-subtle/50 underline-offset-2 hover:text-fg-muted"
              >
                v{VERSION} pre-release
              </a>
            </>
          )}
        </p>
        <div className="mx-auto mt-14 max-w-[600px] sm:mt-16">
          <AppWindow
            screen="ports"
            eager
            alt="Reaper's Ports tab: port 3000 held by node, with a Kill button on each row; launchd is Protected."
          />
        </div>
      </div>
    </header>
  );
}

const FEATURES: {
  tab: string;
  title: string;
  body: string;
  screen: Screen;
  alt: string;
}[] = [
  {
    tab: "Ports",
    title: "Free port 3000 in one click.",
    body: "Find the program holding a port and end it. Press ⌘K and type the port from anywhere in Reaper. It asks first, then frees the port.",
    screen: "palette",
    alt: "Reaper's command palette: typing 3000 shows node on port 3000 with Kill.",
  },
  {
    tab: "Apps",
    title: "Clear your desk.",
    body: "Quit the Apps you are done with, one or several at once. Each one can still ask you to save, and Force Quit is there for the stuck ones.",
    screen: "apps",
    alt: "Reaper's Apps tab: Figma, Music, Notes, Safari, Slack and Xcode, each with a Quit button.",
  },
  {
    tab: "Processes",
    title: "See what slows your Mac.",
    body: "Everything running, sorted by CPU or memory. Kill what runs away; the Processes macOS needs stay protected.",
    screen: "processes",
    alt: "Reaper's Processes tab sorted by CPU: node at 38.5%, Figma, Xcode; WindowServer and kernel_task are Protected.",
  },
];

function Features() {
  return (
    <section
      id="features"
      aria-label="Features"
      className="mx-auto max-w-6xl scroll-mt-8 px-4 pt-28 sm:px-6 sm:pt-36"
    >
      <div className="flex flex-col gap-24 sm:gap-32">
        {FEATURES.map((f, i) => (
          <div
            key={f.tab}
            data-reveal
            className={`flex flex-col items-center gap-10 md:gap-16 ${i % 2 ? "md:flex-row-reverse" : "md:flex-row"}`}
          >
            <div className="w-full md:flex-1">
              <p className="mb-3 text-[13px] font-medium text-fg-subtle">{f.tab}</p>
              <h2 className="text-[clamp(30px,4vw,40px)] leading-[1.1] font-semibold tracking-[-0.025em] text-balance">
                {f.title}
              </h2>
              <p className="mt-4 max-w-md text-[17px] leading-relaxed text-pretty text-fg-muted">
                {f.body}
              </p>
            </div>
            <div className="w-full max-w-[440px] md:flex-[1.1]">
              <AppWindow screen={f.screen} alt={f.alt} />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

const STEPS: { n: string; title: string; body: string; crop: ReactNode }[] = [
  {
    n: "01",
    title: "Find it",
    body: "Type 3000. Reaper shows the program holding it.",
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
    body: "A confirm says exactly what will happen. Cancel is the default.",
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
    body: "The row shows Ended with a check. The port is free.",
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

function Steps() {
  return (
    <section
      aria-labelledby="steps-title"
      className="mx-auto max-w-6xl px-4 pt-32 sm:px-6 sm:pt-44"
    >
      <h2
        id="steps-title"
        data-reveal
        className="text-[clamp(30px,4vw,40px)] leading-[1.1] font-semibold tracking-[-0.025em] text-balance"
      >
        Port 3000 is stuck. Three steps.
      </h2>
      <ol className="mt-12 grid gap-12 md:grid-cols-3 md:gap-8">
        {STEPS.map((s) => (
          <li key={s.n} data-reveal>
            <span className="font-mono text-[15px] text-fg-subtle tabular-nums">{s.n}</span>
            <h3 className="mt-2 text-xl font-semibold tracking-[-0.01em]">{s.title}</h3>
            <p className="mt-2 mb-6 text-[15px] leading-relaxed text-fg-muted">{s.body}</p>
            {s.crop}
          </li>
        ))}
      </ol>
    </section>
  );
}

function Points() {
  const points: [string, ReactNode][] = [
    ["Safe by design.", "Never ends what macOS needs."],
    ["Kill as admin.", "Your password stays with macOS."],
    [
      "Keyboard first.",
      <>
        <kbd className="keycap">⌥</kbd> <kbd className="keycap">⌘</kbd>{" "}
        <kbd className="keycap">K</kbd> from anywhere.
      </>,
    ],
    ["Accessible.", "VoiceOver, high contrast, larger text."],
    ["Updates itself.", "New versions come from GitHub Releases."],
  ];
  return (
    <section aria-label="Highlights" className="mx-auto max-w-6xl px-4 pt-24 sm:px-6">
      <ul
        data-reveal
        className="flex flex-wrap gap-x-8 gap-y-3 text-[15px] leading-relaxed text-fg-muted"
      >
        {points.map(([title, text]) => (
          <li key={title}>
            <strong className="font-semibold text-fg">{title}</strong> {text}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Code({ children }: { children: ReactNode }) {
  return (
    <code className="rounded-[5px] bg-raised px-1.5 py-0.5 font-mono text-[0.9em] text-fg">
      {children}
    </code>
  );
}

function Install() {
  return (
    <section
      id="install"
      aria-labelledby="install-title"
      className="mx-auto max-w-6xl scroll-mt-8 px-4 pt-32 sm:px-6 sm:pt-44"
    >
      <div data-reveal className="max-w-2xl">
        <h2
          id="install-title"
          className="text-[clamp(30px,4vw,40px)] leading-[1.1] font-semibold tracking-[-0.025em]"
        >
          Install and open it.
        </h2>
        <p className="mt-4 text-[17px] leading-relaxed text-pretty text-fg-muted">
          Reaper is free and needs macOS 13 or later on an Apple silicon Mac. It is not notarized by
          Apple (that needs a paid developer account), so macOS asks you once before the first open.
        </p>
        {PRERELEASE && (
          <p className="mt-4 text-[15px] leading-relaxed text-fg-muted">
            <span className="font-semibold text-fg">v{VERSION} pre-release:</span> early testers
            welcome; please{" "}
            <a href={ISSUES} className="text-fg underline underline-offset-2">
              report issues on GitHub
            </a>
            .
          </p>
        )}
      </div>

      <ol data-reveal className="mt-12 grid max-w-2xl gap-8">
        <InstallStep n="1" title="Download">
          Get{" "}
          <a href={DOWNLOAD} className="text-fg underline underline-offset-2">
            Reaper.dmg
          </a>{" "}
          (v{VERSION}), open it and drag Reaper onto Applications.
        </InstallStep>
        <InstallStep n="2" title="Open it the first time">
          <p>
            <span className="text-fg">macOS 15 and later:</span> open Reaper and close the warning.
            Then go to System Settings › Privacy &amp; Security, scroll down, click{" "}
            <span className="text-fg">Open Anyway</span> and confirm with your password.
          </p>
          <p className="mt-3">
            <span className="text-fg">macOS 13 and 14:</span> right-click Reaper in Applications,
            choose <span className="text-fg">Open</span>, then <span className="text-fg">Open</span>{" "}
            again.
          </p>
          <p className="mt-3">
            Or from Terminal: <Code>xattr -dr com.apple.quarantine /Applications/Reaper.app</Code>
          </p>
        </InstallStep>
        <InstallStep n="3" title="Check the download (optional)">
          <Code>shasum -a 256 Reaper.dmg</Code> should match{" "}
          <a href={CHECKSUM} className="text-fg underline underline-offset-2">
            Reaper.dmg.sha256
          </a>
          .
        </InstallStep>
      </ol>
      <p data-reveal className="mt-10 max-w-2xl text-[15px] text-fg-muted">
        Reaper collects no data. It only connects to GitHub to check for updates, and you can turn
        that off.
      </p>
    </section>
  );
}

function InstallStep({ n, title, children }: { n: string; title: string; children: ReactNode }) {
  return (
    <li className="grid grid-cols-[2rem_1fr] gap-x-2">
      <span className="font-mono text-[15px] leading-7 text-fg-subtle tabular-nums">{n}</span>
      <div>
        <h3 className="text-[17px] leading-7 font-semibold">{title}</h3>
        <div className="mt-1 text-[15px] leading-relaxed text-pretty text-fg-muted">{children}</div>
      </div>
    </li>
  );
}

function ClosingCta() {
  return (
    <section
      aria-labelledby="cta-title"
      data-reveal
      className="mx-auto max-w-6xl px-4 pt-36 pb-28 text-center sm:px-6 sm:pt-48"
    >
      <Mark className="mx-auto size-10 text-fg" />
      <h2
        id="cta-title"
        className="mt-6 text-[clamp(30px,4vw,44px)] leading-[1.1] font-semibold tracking-[-0.025em]"
      >
        Ready to clear your Mac?
      </h2>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button href={DOWNLOAD} kind="led">
          Download for macOS
        </Button>
        <Button href={REPO} kind="plate">
          View on GitHub
        </Button>
      </div>
      <p className="mt-4 text-[13px] text-fg-subtle">
        v{VERSION}
        {PRERELEASE && " pre-release"} · Free and open source · macOS 13 or later
      </p>
    </section>
  );
}

function LinkFooter() {
  return (
    <footer className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-3 px-4 py-8 text-[13px] text-fg-subtle sm:px-6">
      <span className="mr-auto flex items-center gap-2 font-semibold text-fg-muted">
        <Mark className="size-4" />
        Reaper
      </span>
      <a href={REPO} className="hover:text-fg">
        GitHub
      </a>
      <a href={RELEASES} className="hover:text-fg">
        Releases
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
