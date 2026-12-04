import { useEffect, useRef, useState, type RefObject } from "react";

import { Announcer } from "@/components/announcer";
import {
  AppsIcon,
  HelpIcon,
  Icon,
  PortsIcon,
  ProcessesIcon,
  SettingsIcon,
} from "@/components/icons";
import { ShortcutKeys } from "@/components/shortcut-keys";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Toaster } from "@/components/ui/toaster";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { AppsTab } from "@/features/apps/apps-tab";
import { PortsTab } from "@/features/ports/ports-tab";
import { ProcessesTab } from "@/features/processes/processes-tab";
import { HelpSheet } from "@/features/help/help-sheet";
import { CommandPalette } from "@/features/palette/command-palette";
import { useHelp } from "@/features/help/use-help";
import { Welcome } from "@/features/help/welcome";
import { SettingsView } from "@/features/settings/settings-view";
import { useSettingsOpen } from "@/features/settings/use-settings-open";
import { useShortcutFailure } from "@/features/settings/use-shortcut-failure";
import { useUpdates } from "@/features/updates/use-updates";
import { TabKeysContext, createTabKeysSlot, useKeyboard } from "@/features/keyboard/use-keyboard";
import { focusListWhenReady } from "@/features/keyboard/use-row-cursor";
import { hideWindow } from "@/lib/commands";
import { shouldFadeTab } from "@/lib/motion";
import { syncSoundEffects } from "@/lib/sound";

const TABS = [
  { value: "apps", label: "Apps", icon: AppsIcon },
  { value: "ports", label: "Ports", icon: PortsIcon },
  { value: "processes", label: "Processes", icon: ProcessesIcon },
] as const;

type TabValue = (typeof TABS)[number]["value"];

/** The shown tab, whether its content fades in, and when it was switched to. */
interface TabView {
  tab: TabValue;
  fade: boolean;
  at: number;
}

const FIRST_VIEW: TabView = { tab: "apps", fade: false, at: Number.NEGATIVE_INFINITY };

export function App() {
  useShortcutFailure();
  const checkForUpdates = useUpdates();
  const [settingsOpen, setSettingsOpen] = useSettingsOpen();
  const [view, setView] = useState<TabView>(FIRST_VIEW);
  const tab = view.tab;
  const setTab = (next: TabValue) => {
    const at = performance.now();
    setView((last) =>
      last.tab === next ? last : { tab: next, fade: shouldFadeTab(at - last.at), at },
    );
  };
  const tabsRef = useRef<HTMLDivElement>(null);
  useFadeDone(tabsRef, () => setView((last) => (last.fade ? { ...last, fade: false } : last)));
  const panel = { className: "min-h-0", "data-fade": view.fade };
  // Bumped by ⌘1-3, so focus moves to the list even when the tab did not change.
  const [listFocusRequest, setListFocusRequest] = useState(0);
  const [tabKeys] = useState(createTabKeysSlot);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const help = useHelp();
  const cover = help.welcomeOpen ? "welcome" : settingsOpen ? "settings" : null;
  const covered = cover !== null;
  const soundEffects = help.settings?.soundEffects ?? false;
  useEffect(() => syncSoundEffects(soundEffects), [soundEffects]);
  const header = useRef<HTMLElement>(null);
  const helpButton = useRef<HTMLButtonElement>(null);
  const settingsButton = useRef<HTMLButtonElement>(null);
  useReturnFocus({
    listFocusRequest,
    settingsOpen,
    welcomeOpen: help.welcomeOpen,
    welcomeFromHelp: help.welcomeFromHelp,
    header,
    helpButton,
    settingsButton,
  });
  useKeyboard({
    slot: tabKeys,
    cover,
    onTab: (index) => {
      setTab(TABS[index].value);
      setListFocusRequest((count) => count + 1);
    },
    onCloseSettings: () => setSettingsOpen(false),
    onEscapeIdle: () => void hideWindow(),
    onHelp: help.openHelp,
    onSettings: () => setSettingsOpen(true),
    onPalette: () => setPaletteOpen(true),
  });

  return (
    <TabKeysContext value={tabKeys}>
      <TooltipProvider>
        {help.welcomeOpen && help.settings !== null ? (
          <Welcome
            settings={help.settings}
            onSettingsChange={help.setSettings}
            onDone={help.finishWelcome}
          />
        ) : (
          settingsOpen && <SettingsView onClose={() => setSettingsOpen(false)} />
        )}
        {/* Hidden, not unmounted, so each tab keeps its search and scroll while Settings is open. */}
        <Tabs
          ref={tabsRef}
          value={tab}
          onValueChange={(value: TabValue) => setTab(value)}
          className="h-full gap-0"
          hidden={covered}
        >
          <AppHeader
            ref={header}
            helpButton={helpButton}
            settingsButton={settingsButton}
            onOpenHelp={help.openHelp}
            onOpenSettings={() => setSettingsOpen(true)}
          />
          <TabsContent value="apps" {...panel}>
            <AppsTab />
          </TabsContent>
          <TabsContent value="ports" {...panel}>
            <PortsTab />
          </TabsContent>
          <TabsContent value="processes" {...panel}>
            <ProcessesTab />
          </TabsContent>
        </Tabs>
        <HelpSheet
          open={help.helpOpen}
          onOpenChange={help.setHelpOpen}
          openReaperShortcut={help.settings?.shortcut.shortcut ?? "alt+super+KeyK"}
          onShowWelcome={help.showWelcome}
        />
        <CommandPalette
          open={paletteOpen}
          onOpenChange={setPaletteOpen}
          settings={help.settings}
          onSettingsChange={help.setSettings}
          onOpenSettings={() => setSettingsOpen(true)}
          onOpenHelp={help.openHelp}
          onRefresh={() => tabKeys.get()?.refresh()}
          onShowWelcome={help.showWelcome}
          onCheckForUpdates={checkForUpdates}
        />
      </TooltipProvider>
      <Toaster />
      <Announcer />
    </TabKeysContext>
  );
}

/**
 * Drops the tab fade once it ran or was cut off, so un-hiding the tabs after Settings does not
 * replay it. React has no `animationcancel` prop, so both events are heard on the tabs' root.
 */
function useFadeDone(tabs: RefObject<HTMLElement | null>, onDone: () => void) {
  const latest = useRef(onDone);
  useEffect(() => {
    latest.current = onDone;
  });
  useEffect(() => {
    const root = tabs.current;
    if (!root) return;
    const done = (event: AnimationEvent) => {
      if (event.animationName === "tab-in") latest.current();
    };
    root.addEventListener("animationend", done);
    root.addEventListener("animationcancel", done);
    return () => {
      root.removeEventListener("animationend", done);
      root.removeEventListener("animationcancel", done);
    };
  }, [tabs]);
}

/**
 * Settings and Welcome replace the tabs, so the control that had focus is hidden while they are
 * open. When they close, focus goes to where the user will look next: the Settings button after
 * Settings, the Help button after a Welcome opened from Help, the selected tab after the first-run
 * Welcome. After ⌘1-3 (from a tab or from Settings) it goes to the shown list's active row. A
 * returned button does not open its tooltip: the user did not move to it.
 */
function useReturnFocus({
  listFocusRequest,
  settingsOpen,
  welcomeOpen,
  welcomeFromHelp,
  header,
  helpButton,
  settingsButton,
}: {
  listFocusRequest: number;
  settingsOpen: boolean;
  welcomeOpen: boolean;
  welcomeFromHelp: boolean;
  header: RefObject<HTMLElement | null>;
  helpButton: RefObject<HTMLButtonElement | null>;
  settingsButton: RefObject<HTMLButtonElement | null>;
}) {
  const was = useRef({ listFocusRequest, settingsOpen, welcomeOpen, welcomeFromHelp });
  useEffect(() => {
    const before = was.current;
    was.current = { listFocusRequest, settingsOpen, welcomeOpen, welcomeFromHelp };
    if (settingsOpen || welcomeOpen) return;
    const selectedTab =
      header.current?.querySelector<HTMLElement>("[role='tab'][aria-selected='true']") ?? null;
    if (listFocusRequest !== before.listFocusRequest) return focusListWhenReady(selectedTab);
    let target: HTMLElement | null = null;
    if (before.settingsOpen) target = settingsButton.current;
    else if (before.welcomeOpen && before.welcomeFromHelp) target = helpButton.current;
    else if (before.welcomeOpen) target = selectedTab;
    if (target !== null) focusQuietly(target);
  }, [
    listFocusRequest,
    settingsOpen,
    welcomeOpen,
    welcomeFromHelp,
    header,
    helpButton,
    settingsButton,
  ]);
}

/** Focuses with the ring shown; `data-quiet-focus` holds its tooltip back until it is left. */
function focusQuietly(element: HTMLElement) {
  element.dataset.quietFocus = "";
  element.addEventListener(
    "blur",
    () => {
      delete element.dataset.quietFocus;
    },
    { once: true },
  );
  element.focus({ focusVisible: true } as FocusOptions);
}

/** Traffic lights, the tabs (icon and name), then Help and Settings. The drag region. */
function AppHeader({
  ref,
  helpButton,
  settingsButton,
  onOpenHelp,
  onOpenSettings,
}: {
  ref: RefObject<HTMLElement | null>;
  helpButton: RefObject<HTMLButtonElement | null>;
  settingsButton: RefObject<HTMLButtonElement | null>;
  onOpenHelp: () => void;
  onOpenSettings: () => void;
}) {
  return (
    <header
      ref={ref}
      data-tauri-drag-region
      className="flex h-12 shrink-0 items-center gap-2 px-3 in-data-[window=normal]:pl-20"
    >
      <div data-tauri-drag-region className="mr-1 flex min-w-0 flex-1 justify-center">
        <TabsList>
          {TABS.map((tab, index) => (
            <TabsTrigger
              key={tab.value}
              value={tab.value}
              aria-keyshortcuts={`Meta+${index + 1}`}
              className="px-2.5"
            >
              <Icon icon={tab.icon} strokeWidth={1.8} aria-hidden className="max-[440px]:hidden" />
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
      <HeaderButton
        ref={helpButton}
        label="Help"
        keys={["?"]}
        ariaKeys="?"
        icon={HelpIcon}
        onClick={onOpenHelp}
      />
      <HeaderButton
        ref={settingsButton}
        label="Settings"
        keys="mod+comma"
        ariaKeys="Meta+,"
        icon={SettingsIcon}
        onClick={onOpenSettings}
      />
    </header>
  );
}

function HeaderButton({
  ref,
  label,
  keys,
  ariaKeys,
  icon,
  onClick,
}: {
  ref: RefObject<HTMLButtonElement | null>;
  label: string;
  keys: string | readonly string[];
  ariaKeys: string;
  icon: typeof HelpIcon;
  onClick: () => void;
}) {
  return (
    <Tooltip
      onOpenChange={(open, details) => {
        // Focus put back here by `useReturnFocus` shows the ring, not the tooltip.
        const quiet = ref.current?.dataset.quietFocus !== undefined;
        if (open && quiet && details.reason === "trigger-focus") details.cancel();
      }}
    >
      <TooltipTrigger
        render={
          <Button
            ref={ref}
            variant="secondary"
            size="icon"
            aria-label={label}
            aria-keyshortcuts={ariaKeys}
            onClick={onClick}
          />
        }
      >
        <Icon icon={icon} strokeWidth={1.8} aria-hidden />
      </TooltipTrigger>
      <TooltipContent side="bottom">
        {label}
        <ShortcutKeys keys={keys} />
      </TooltipContent>
    </Tooltip>
  );
}
