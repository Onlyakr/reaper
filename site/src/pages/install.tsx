import type { ReactNode } from "react";

import { Page } from "../components/layout";
import { Reveal, Words } from "../components/motion";
import { CHECKSUM, DOWNLOAD, ISSUES, PRERELEASE, VERSION } from "../links";

export function Install() {
  return (
    <Page>
      <main className="mx-auto max-w-2xl px-4 pt-20 sm:px-6 sm:pt-28">
        <Words
          as="h1"
          onLoad
          text="Install and open it."
          className="text-[clamp(36px,6vw,56px)] leading-[1.05] font-semibold tracking-[-0.035em]"
        />
        <Reveal onLoad delay={0.3}>
          <p className="mt-5 text-[17px] leading-relaxed text-pretty text-fg-muted">
            Reaper is free and open source, for macOS 13 or later on an Apple silicon Mac. It is not
            notarized by Apple (that needs a paid developer account), so macOS asks you once before
            the first open.
          </p>
          {PRERELEASE && (
            <p className="mt-4 text-[15px] leading-relaxed text-fg-muted">
              <span className="font-semibold text-fg">v{VERSION} is a pre-release:</span> early
              testers welcome; please{" "}
              <a href={ISSUES} className="text-fg underline underline-offset-2">
                report issues on GitHub
              </a>
              .
            </p>
          )}
        </Reveal>

        <ol className="mt-14 grid gap-10">
          <Step n="1" title="Download" delay={0.4}>
            Get{" "}
            <a href={DOWNLOAD} className="text-fg underline underline-offset-2">
              Reaper.dmg
            </a>{" "}
            (v{VERSION}), open it and drag Reaper onto Applications.
          </Step>
          <Step n="2" title="Open it the first time" delay={0.5}>
            <p>
              <span className="text-fg">macOS 15 and later:</span> open Reaper and close the
              warning. Then go to System Settings › Privacy &amp; Security, scroll down, click{" "}
              <span className="text-fg">Open Anyway</span> and confirm with your password.
            </p>
            <p className="mt-3">
              <span className="text-fg">macOS 13 and 14:</span> right-click Reaper in Applications,
              choose <span className="text-fg">Open</span>, then{" "}
              <span className="text-fg">Open</span> again.
            </p>
            <p className="mt-3">
              Or from Terminal: <Code>xattr -dr com.apple.quarantine /Applications/Reaper.app</Code>
            </p>
          </Step>
          <Step n="3" title="Check the download (optional)">
            <Code>shasum -a 256 Reaper.dmg</Code> should match{" "}
            <a href={CHECKSUM} className="text-fg underline underline-offset-2">
              Reaper.dmg.sha256
            </a>
            .
          </Step>
        </ol>
        <Reveal>
          <p className="mt-14 border-t border-white/6 pt-8 text-[15px] leading-relaxed text-fg-muted">
            Reaper collects no data. It only connects to GitHub to check for updates, and you can
            turn that off.
          </p>
        </Reveal>
      </main>
    </Page>
  );
}

function Step({
  n,
  title,
  delay,
  children,
}: {
  n: string;
  title: string;
  delay?: number;
  children: ReactNode;
}) {
  return (
    <li>
      <Reveal delay={delay} className="grid grid-cols-[2rem_1fr] gap-x-2">
        <span className="font-mono text-[15px] leading-7 text-fg-subtle tabular-nums">{n}</span>
        <div>
          <h2 className="text-[17px] leading-7 font-semibold">{title}</h2>
          <div className="mt-1 text-[15px] leading-relaxed text-pretty text-fg-muted">
            {children}
          </div>
        </div>
      </Reveal>
    </li>
  );
}

function Code({ children }: { children: ReactNode }) {
  return (
    <code className="rounded-[5px] bg-raised px-1.5 py-0.5 font-mono text-[0.9em] break-all text-fg">
      {children}
    </code>
  );
}
