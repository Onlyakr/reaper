import { ChromeBackground } from "../components/chrome-background";
import { Features } from "../components/features";
import { Button, GitHubIcon, Page } from "../components/layout";
import { Annotation, LiveDemo } from "../components/live-demo";
import { Marquee } from "../components/marquee";
import { Reveal, Words } from "../components/motion";
import { Steps } from "../components/steps";
import { DOWNLOAD, REPO } from "../links";

export function Home() {
  return (
    <Page>
      <Hero />
      <main>
        <Features />
        <Steps />
        <Marquee />
      </main>
    </Page>
  );
}

function Hero() {
  return (
    <header id="top" className="relative -mt-14 pt-14">
      <ChromeBackground />
      <div className="relative z-10 mx-auto max-w-6xl px-4 pt-16 text-center sm:px-6 sm:pt-24">
        <Words
          as="h1"
          onLoad
          delay={0.1}
          text="End anything on your Mac."
          className="mx-auto max-w-3xl text-[clamp(44px,9vw,88px)] leading-[1.02] font-semibold tracking-[-0.04em] text-balance"
        />
        <Reveal onLoad delay={0.45}>
          <p className="mx-auto mt-5 max-w-md text-[17px] leading-relaxed text-pretty text-fg-muted">
            Quit Apps, free a stuck port and kill runaway Processes, from one calm window.
          </p>
        </Reveal>
        <Reveal onLoad delay={0.55}>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Button href={DOWNLOAD} kind="led">
              Download for macOS
            </Button>
            <Button href={REPO} kind="plate">
              <GitHubIcon className="size-4" />
              View on GitHub
            </Button>
          </div>
          <a
            href="/install/"
            className="mt-5 inline-block text-[13px] text-fg-subtle transition-colors hover:text-fg"
          >
            How to open it →
          </a>
        </Reveal>
      </div>
      <div className="relative z-10 mx-auto mt-16 max-w-[1168px] px-6 sm:mt-20">
        <Glow />
        <Reveal onLoad scale delay={0.7} className="relative">
          <Annotation />
          <LiveDemo />
        </Reveal>
      </div>
    </header>
  );
}

/** Cloudflare-style light rising from under the window, in chrome white. */
function Glow() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-x-0 -bottom-[18%] h-[90%]"
      style={{
        background:
          "radial-gradient(50% 45% at 50% 78%, rgb(236 236 244 / 0.22), rgb(236 236 244 / 0.06) 55%, transparent 75%), radial-gradient(28% 22% at 50% 92%, rgb(255 255 255 / 0.28), transparent 70%)",
        filter: "blur(24px)",
      }}
    />
  );
}
