import { useEffect, useRef, useState } from "react";

import { BrandMark } from "@/components/brand-mark";
import { Icon, LockIcon } from "@/components/icons";
import { ShortcutKeys } from "@/components/shortcut-keys";
import { Step, Stepper } from "@/components/ui/stepper";
import { Switch } from "@/components/ui/switch";
import { TAB_STORY } from "@/features/list/tab-copy";
import { SettingGroup, SettingRow } from "@/features/settings/settings-view";
import { markWindowMode } from "@/features/settings/window-mode";
import { UPDATE_PRIVACY } from "@/features/updates/update-copy";
import {
  setCheckForUpdates,
  setLaunchAtLogin,
  setMenuBarOnly,
  setSoundEffects,
  type Settings,
} from "@/lib/commands";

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
  const openKeys = settings.shortcut.shortcut;

  const primaryRef = useRef<HTMLButtonElement>(null);
  // Take focus on open, so keys never reach the tabs behind and Return goes to the next step. The
  // button sits in the named region, so VoiceOver still says "Welcome to Reaper" first.
  useEffect(() => primaryRef.current?.focus(), []);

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
        primaryRef={primaryRef}
        className="flex-1"
      >
        <Step title="What Reaper does">
          <div className="mx-auto flex max-w-md flex-col items-center text-center">
            <BrandMark className="size-10 text-fg" />
            <h1 className="mt-4 text-welcome font-semibold text-fg">Welcome to Reaper</h1>
            <p className="mt-2 max-w-sm text-body text-pretty text-fg-muted">
              End what you don't need, from one place. Open it from the menu bar scythe or with{" "}
              <ShortcutKeys keys={openKeys} inline />.
            </p>
            <ul className="mt-8 flex w-full flex-col gap-4 text-left">
              {TAB_GUIDE.map((tab) => (
                <li key={tab.key} className="flex gap-3">
                  <Icon
                    icon={tab.icon}
                    strokeWidth={1.8}
                    aria-hidden
                    className="mt-px size-4.5 shrink-0 text-fg-muted"
                  />
                  <div className="flex flex-col gap-1">
                    <h2 className="font-medium text-fg">{tab.label}</h2>
                    <p className="text-fg-muted">{TAB_STORY[tab.key]}</p>
                  </div>
                </li>
              ))}
            </ul>
            {/* The one box on this screen: the safety promise is what matters most. */}
            <p className="mt-8 flex w-full gap-3 rounded-panel bg-raised p-4 text-left text-fg">
              <Icon
                icon={LockIcon}
                strokeWidth={1.8}
                aria-hidden
                className="mt-px size-4.5 shrink-0"
              />
              Reaper asks before it ends anything risky, and never ends what macOS needs to run.
            </p>
          </div>
        </Step>
        <Step title="Set up">
          <div className="mx-auto flex max-w-md flex-col gap-8">
            <div className="text-center">
              <h1 className="text-welcome font-semibold text-fg">Set up Reaper</h1>
              <p className="mt-2 text-body text-fg-muted">
                You can change these any time in Settings.
              </p>
            </div>
            {error && (
              <div
                role="alert"
                className="rounded-panel border border-danger/40 px-3 py-2.5 text-body text-danger"
              >
                {error}
              </div>
            )}
            <SettingGroup>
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
              <SettingRow label="Sound effects">
                <Switch
                  aria-label="Sound effects"
                  checked={settings.soundEffects}
                  onCheckedChange={(checked) => apply(setSoundEffects(checked))}
                />
              </SettingRow>
              <SettingRow
                label="Check for updates automatically"
                hint={<p className="text-caption text-fg-muted">{UPDATE_PRIVACY}</p>}
              >
                <Switch
                  aria-label="Check for updates automatically"
                  checked={settings.checkForUpdates}
                  onCheckedChange={(checked) => apply(setCheckForUpdates(checked))}
                />
              </SettingRow>
            </SettingGroup>
            {/* The one box on this screen: the shortcut to try now. */}
            <p className="rounded-panel bg-raised p-4 text-center text-fg">
              Try it: press <ShortcutKeys keys={openKeys} inline /> any time to open Reaper.
            </p>
          </div>
        </Step>
      </Stepper>
    </div>
  );
}
