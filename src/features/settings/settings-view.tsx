import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";

import { BackIcon, Icon } from "@/components/icons";
import { ShortcutKeys } from "@/components/shortcut-keys";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { SegmentedControl } from "@/components/ui/segmented-control";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import {
  getSettings,
  setCheckForUpdates,
  setGracePeriod,
  setLaunchAtLogin,
  setMenuBarOnly,
  setShortcut,
  setShortcutRecording,
  setSoundEffects,
  setTextSize,
  type Settings,
  type TextSize,
} from "@/lib/commands";
import { UPDATE_PRIVACY } from "@/features/updates/update-copy";
import { syncSoundEffects } from "@/lib/sound";

import { captureShortcut } from "./shortcut-keys";
import { markTextSize } from "./text-size";
import { markWindowMode } from "./window-mode";

const DEFAULT_SHORTCUT = "alt+super+KeyK";

const TEXT_SIZES: readonly { value: TextSize; label: string }[] = [
  { value: "default", label: "Default" },
  { value: "large", label: "Large" },
];

type Recorder =
  | { kind: "idle" }
  | { kind: "listening"; label: string }
  | { kind: "saving"; label: string };

function firstValue(value: number | readonly number[]): number {
  return typeof value === "number" ? value : (value[0] ?? 3);
}

/** One setting: its label and control on a line, an optional hint 4 px below. */
export function SettingRow({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-12 flex-col justify-center gap-1 py-3">
      <div className="flex items-center justify-between gap-4">
        <span className="text-body text-fg">{label}</span>
        {children}
      </div>
      {hint}
    </div>
  );
}

/**
 * Settings that belong together: a section title, then the settings with a hairline between
 * them. No panel around them; the space between groups does the grouping.
 */
export function SettingGroup({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      {title && <h2 className="font-semibold text-fg">{title}</h2>}
      <div className="divide-y divide-border">{children}</div>
    </section>
  );
}

export function SettingsView({ onClose }: { onClose: () => void }) {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [shortcutError, setShortcutError] = useState<string | null>(null);
  const [recorder, setRecorder] = useState<Recorder>({ kind: "idle" });
  const [grace, setGrace] = useState<number | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  // Settings replaces the tabs, so it takes focus: VoiceOver starts here and Tab stays inside.
  useEffect(() => rootRef.current?.focus(), []);

  useEffect(() => {
    void getSettings().then(setSettings, (reason: unknown) => setError(String(reason)));
  }, []);

  useEffect(() => {
    const listening = recorder.kind === "listening";
    void setShortcutRecording(listening);
    return () => {
      if (listening) void setShortcutRecording(false);
    };
  }, [recorder.kind]);

  const apply = useCallback((change: Promise<Settings>) => {
    return change.then(
      (next) => {
        setSettings(next);
        setError(null);
      },
      (reason: unknown) => setError(String(reason)),
    );
  }, []);

  const saveShortcut = useCallback((accelerator: string, label: string) => {
    setRecorder({ kind: "saving", label });
    void setShortcut(accelerator)
      .then(
        (next) => {
          setSettings(next);
          setShortcutError(null);
        },
        (reason: unknown) => setShortcutError(String(reason)),
      )
      .finally(() => setRecorder({ kind: "idle" }));
  }, []);

  const onRecorderKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (recorder.kind !== "listening") return;
    event.preventDefault();
    event.stopPropagation();
    const captured = captureShortcut(event);
    switch (captured.kind) {
      case "pending":
        setRecorder({ kind: "listening", label: captured.label });
        break;
      case "cancel":
        setRecorder({ kind: "idle" });
        break;
      case "invalid":
        setShortcutError(`${captured.label}: ${captured.reason}.`);
        setRecorder({ kind: "listening", label: "" });
        break;
      case "shortcut":
        saveShortcut(captured.accelerator, captured.label);
        break;
    }
  };

  const shortcutLabel =
    recorder.kind === "idle" ? (settings?.shortcut.label ?? "") : recorder.label || "Type shortcut";
  const shortcutProblem = shortcutError ?? settings?.shortcut.error ?? null;
  const graceSecs = grace ?? settings?.gracePeriodSecs ?? 3;

  return (
    <div
      ref={rootRef}
      tabIndex={-1}
      role="region"
      aria-labelledby="settings-title"
      className="flex h-full flex-col outline-none"
    >
      <header
        data-tauri-drag-region
        className="flex h-12 shrink-0 items-center gap-2 px-3 in-data-[window=normal]:pl-20"
      >
        <Tooltip>
          <TooltipTrigger
            render={<Button variant="ghost" size="icon-sm" aria-label="Back" onClick={onClose} />}
          >
            <Icon icon={BackIcon} aria-hidden />
          </TooltipTrigger>
          <TooltipContent side="bottom">Back to the list</TooltipContent>
        </Tooltip>
        <h1 id="settings-title" className="text-heading font-semibold text-fg">
          Settings
        </h1>
      </header>
      <div className="flex min-h-0 flex-1 flex-col gap-8 overflow-y-auto px-4 pt-2 pb-6">
        {error && (
          <div
            role="alert"
            className="rounded-panel border border-danger/40 px-3 py-2.5 text-body text-danger"
          >
            {error}
          </div>
        )}
        <SettingGroup title="Opening Reaper">
          <SettingRow label="Open at login">
            <Switch
              aria-label="Open Reaper at login"
              checked={settings?.launchAtLogin ?? false}
              disabled={settings === null}
              onCheckedChange={(checked) => void apply(setLaunchAtLogin(checked))}
            />
          </SettingRow>
          <SettingRow
            label="Show Reaper in the menu bar only"
            hint={
              <p className="text-caption text-fg-muted">
                No Dock icon. Reaper opens under its menu bar icon and hides when you click away.
              </p>
            }
          >
            <Switch
              aria-label="Show Reaper in the menu bar only"
              checked={settings?.menuBarOnly ?? false}
              disabled={settings === null}
              onCheckedChange={(checked) =>
                void apply(
                  setMenuBarOnly(checked).then((next) => {
                    markWindowMode(next.menuBarOnly);
                    return next;
                  }),
                )
              }
            />
          </SettingRow>
          <SettingRow
            label="Shortcut"
            hint={
              shortcutProblem ? (
                <p role="alert" className="text-caption text-danger">
                  {shortcutProblem}
                </p>
              ) : recorder.kind === "listening" ? (
                <p className="text-caption text-fg-muted">
                  Press a key with <ShortcutKeys keys={["⌘"]} inline />,{" "}
                  <ShortcutKeys keys={["⌥"]} inline /> or <ShortcutKeys keys={["⌃"]} inline />.{" "}
                  <ShortcutKeys keys="escape" inline /> to cancel.
                </p>
              ) : null
            }
          >
            <div className="flex items-center gap-1">
              <Button
                variant="outline"
                aria-label={`Shortcut ${shortcutLabel}. Press to record a new one`}
                aria-pressed={recorder.kind === "listening"}
                disabled={settings === null || recorder.kind === "saving"}
                className="min-w-24 data-[listening]:border-ring"
                data-listening={recorder.kind === "listening" ? "" : undefined}
                // While it listens, Esc and ⌘1-3 are the new shortcut, not "leave Settings".
                data-own-keys={recorder.kind === "listening" ? "" : undefined}
                onClick={() => {
                  setShortcutError(null);
                  setRecorder(
                    recorder.kind === "listening"
                      ? { kind: "idle" }
                      : { kind: "listening", label: "" },
                  );
                }}
                onKeyDown={onRecorderKeyDown}
                onBlur={() => {
                  if (recorder.kind === "listening") setRecorder({ kind: "idle" });
                }}
              >
                {recorder.kind === "idle" ? (
                  <ShortcutKeys keys={settings?.shortcut.shortcut ?? []} />
                ) : (
                  <span className="text-fg-muted">{shortcutLabel}</span>
                )}
              </Button>
              {settings !== null && settings.shortcut.shortcut !== DEFAULT_SHORTCUT && (
                <Button variant="ghost" onClick={() => saveShortcut(DEFAULT_SHORTCUT, "⌥⌘K")}>
                  Reset
                </Button>
              )}
            </div>
          </SettingRow>
        </SettingGroup>
        <SettingGroup title="Look and sound">
          <SettingRow label="Text size">
            <SegmentedControl
              aria-label="Text size"
              value={settings?.textSize ?? "default"}
              disabled={settings === null}
              options={TEXT_SIZES}
              onValueChange={(size) => {
                markTextSize(size);
                void apply(
                  setTextSize(size).then(
                    (next) => {
                      markTextSize(next.textSize);
                      return next;
                    },
                    (reason: unknown) => {
                      markTextSize(settings?.textSize ?? "default");
                      throw reason;
                    },
                  ),
                );
              }}
            />
          </SettingRow>
          <SettingRow label="Sound effects">
            <Switch
              aria-label="Sound effects"
              checked={settings?.soundEffects ?? false}
              disabled={settings === null}
              onCheckedChange={(checked) =>
                void apply(
                  setSoundEffects(checked).then((next) => {
                    syncSoundEffects(next.soundEffects);
                    return next;
                  }),
                )
              }
            />
          </SettingRow>
        </SettingGroup>
        <SettingGroup title="Kill">
          <SettingRow
            label="Grace Period"
            hint={
              <p className="text-caption text-fg-muted">
                How long Kill lets a Process close itself before it forces it.
              </p>
            }
          >
            <div className="flex w-44 items-center gap-3">
              <Slider
                aria-label="Grace Period in seconds"
                min={1}
                max={10}
                step={1}
                value={[graceSecs]}
                disabled={settings === null}
                onValueChange={(value) => setGrace(firstValue(value))}
                onValueCommitted={(value) => {
                  void apply(setGracePeriod(firstValue(value))).finally(() => setGrace(null));
                }}
              />
              <span className="w-10 shrink-0 text-right font-mono text-body text-fg">
                {graceSecs} s
              </span>
            </div>
          </SettingRow>
        </SettingGroup>
        <SettingGroup title="Updates">
          <SettingRow
            label="Check for updates automatically"
            hint={<p className="text-caption text-fg-muted">Once a day. {UPDATE_PRIVACY}</p>}
          >
            <Switch
              aria-label="Check for updates automatically"
              checked={settings?.checkForUpdates ?? true}
              disabled={settings === null}
              onCheckedChange={(checked) => void apply(setCheckForUpdates(checked))}
            />
          </SettingRow>
        </SettingGroup>
      </div>
    </div>
  );
}
