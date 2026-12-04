import { useEffect, useRef, useState } from "react";

import { BrandMark } from "@/components/brand-mark";
import { Icon, LockIcon } from "@/components/icons";
import { ShortcutKeys } from "@/components/shortcut-keys";
import { Step, Stepper } from "@/components/ui/stepper";
import { Switch } from "@/components/ui/switch";
import { TAB_STORY } from "@/features/list/tab-copy";
import { SettingRow } from "@/features/settings/settings-view";
import { markWindowMode } from "@/features/settings/window-mode";
import { setLaunchAtLogin, setMenuBarOnly, setSoundEffects, type Settings } from "@/lib/commands";

import { TAB_GUIDE } from "./tabs";

/** Shown once on first launch, and again from Help. Two steps: what Reaper is, then set up. */
export function Welcome({
  settings,
  onSettingsChange,
  onDone,
}: {
  settings: Settings;
  onSettingsChange: (settings: Settings) => void;
  onDone: () => void;
}) {
  const [step, setStep] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const openKeys = settings.shortcut.shortcut;

  // Take focus on open, so VoiceOver starts at the Welcome and keys never reach the tabs behind.
  useEffect(() => rootRef.current?.focus(), []);

  const apply = (change: Promise<Settings>) =>
    void change.then(
      (next) => {
        onSettingsChange(next);
        setError(null);
      },
      (reason: unknown) => setError(String(reason)),
    );

  return (
    <div
      ref={rootRef}
      tabIndex={-1}
      role="region"
      aria-label="Welcome to Reaper"
      className="flex h-full flex-col outline-none"
    >
      <div data-tauri-drag-region className="h-12 shrink-0" />
      <Stepper
        step={step}
        onStepChange={setStep}
        onComplete={onDone}
        completeLabel="Get started"
        className="flex-1"
      >
        <Step title="What Reaper does">
          <div className="mx-auto flex max-w-md flex-col items-center text-center">
            <div className="mb-3 grid size-14 place-items-center rounded-[14px] border bg-bg text-fg shadow-[inset_0_1px_0_var(--hover)]">
              <BrandMark className="size-7.5" />
            </div>
            <h1 className="text-welcome font-semibold text-fg">Welcome to Reaper</h1>
            <p className="mt-1 max-w-sm text-body text-fg-muted">
              End what you don't need, from one place. Reaper lives in your menu bar: click the
              scythe or press <ShortcutKeys keys={openKeys} /> any time.
            </p>
            <ul className="mt-5 flex w-full flex-col gap-2 text-left">
              {TAB_GUIDE.map((tab) => (
                <li key={tab.key} className="flex gap-3 rounded-panel border bg-raised p-3">
                  <span className="grid size-8 shrink-0 place-items-center rounded-control bg-hover">
                    <Icon icon={tab.icon} strokeWidth={1.8} aria-hidden className="size-4.5" />
                  </span>
                  <div>
                    <h2 className="font-semibold text-fg">{tab.label}</h2>
                    <p className="text-fg-muted">{TAB_STORY[tab.key]}</p>
                  </div>
                </li>
              ))}
            </ul>
            <p className="mt-3 flex w-full gap-2.5 rounded-panel bg-raised px-3 py-2.5 text-left text-fg-muted">
              <Icon
                icon={LockIcon}
                strokeWidth={1.8}
                aria-hidden
                className="mt-px size-4 shrink-0"
              />
              Safe by design: Reaper always asks before it ends anything risky, and never ends what
              macOS needs to run.
            </p>
          </div>
        </Step>
        <Step title="Set up">
          <div className="mx-auto flex max-w-md flex-col gap-4">
            <div className="text-center">
              <h1 className="text-welcome font-semibold text-fg">Set up Reaper</h1>
              <p className="mt-1 text-body text-fg-muted">
                You can change these any time in Settings.
              </p>
            </div>
            {error && (
              <div
                role="alert"
                className="rounded-control border border-danger/40 px-3 py-2 text-body text-danger"
              >
                {error}
              </div>
            )}
            <div className="divide-y divide-border rounded-panel border bg-raised">
              <SettingRow label="Open at login">
                <Switch
                  aria-label="Open Reaper at login"
                  checked={settings.launchAtLogin}
                  onCheckedChange={(checked) => apply(setLaunchAtLogin(checked))}
                />
              </SettingRow>
              <SettingRow
                label="Show Reaper in the menu bar only"
                hint={
                  <p className="text-caption text-fg-muted">
                    No Dock icon. Reaper opens under its menu bar icon and hides when you click
                    away.
                  </p>
                }
              >
                <Switch
                  aria-label="Show Reaper in the menu bar only"
                  checked={settings.menuBarOnly}
                  onCheckedChange={(checked) =>
                    apply(
                      setMenuBarOnly(checked).then((next) => {
                        markWindowMode(next.menuBarOnly);
                        return next;
                      }),
                    )
                  }
                />
              </SettingRow>
              <SettingRow
                label="Sound effects"
                hint={
                  <p className="text-caption text-fg-muted">
                    Short sounds when something ends or fails.
                  </p>
                }
              >
                <Switch
                  aria-label="Sound effects"
                  checked={settings.soundEffects}
                  onCheckedChange={(checked) => apply(setSoundEffects(checked))}
                />
              </SettingRow>
            </div>
            <p className="rounded-panel border border-dashed px-3 py-2.5 text-center text-fg-muted">
              Press <ShortcutKeys keys={openKeys} /> any time to open Reaper.
            </p>
          </div>
        </Step>
      </Stepper>
    </div>
  );
}
