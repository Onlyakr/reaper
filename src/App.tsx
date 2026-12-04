import { useEffect, useState } from "react";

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
import { useHelp } from "@/features/help/use-help";
import { Welcome } from "@/features/help/welcome";
import { SettingsView } from "@/features/settings/settings-view";
import { useSettingsOpen } from "@/features/settings/use-settings-open";
import { useShortcutFailure } from "@/features/settings/use-shortcut-failure";
import { TabKeysContext, createTabKeysSlot, useKeyboard } from "@/features/keyboard/use-keyboard";
import { hideWindow } from "@/lib/commands";
import { syncSoundEffects } from "@/lib/sound";

const TABS = [
  { value: "apps", label: "Apps", icon: AppsIcon },
  { value: "ports", label: "Ports", icon: PortsIcon },
  { value: "processes", label: "Processes", icon: ProcessesIcon },
] as const;

type TabValue = (typeof TABS)[number]["value"];

/** DESIGN.md: tooltips open after 600 ms. */
const TOOLTIP_DELAY_MS = 600;

export function App() {
  useShortcutFailure();
  const [settingsOpen, setSettingsOpen] = useSettingsOpen();
  const [tab, setTab] = useState<TabValue>("apps");
  const [tabKeys] = useState(createTabKeysSlot);
  const help = useHelp();
  const covered = settingsOpen || help.welcomeOpen;
  const soundEffects = help.settings?.soundEffects ?? false;
  useEffect(() => syncSoundEffects(soundEffects), [soundEffects]);
  useKeyboard({
    slot: tabKeys,
    enabled: !covered,
    onTab: (index) => setTab(TABS[index].value),
    onEscapeIdle: () => void hideWindow(),
    onHelp: help.openHelp,
  });

  return (
    <TabKeysContext value={tabKeys}>
      <TooltipProvider delay={TOOLTIP_DELAY_MS}>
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
          value={tab}
          onValueChange={(value: TabValue) => setTab(value)}
          className="h-full gap-0"
          hidden={covered}
        >
          <AppHeader onOpenHelp={help.openHelp} onOpenSettings={() => setSettingsOpen(true)} />
          <TabsContent value="apps" className="min-h-0">
            <AppsTab />
          </TabsContent>
          <TabsContent value="ports" className="min-h-0">
            <PortsTab />
          </TabsContent>
          <TabsContent value="processes" className="min-h-0">
            <ProcessesTab />
          </TabsContent>
        </Tabs>
        <HelpSheet
          open={help.helpOpen}
          onOpenChange={help.setHelpOpen}
          openReaperShortcut={help.settings?.shortcut.shortcut ?? "alt+super+KeyK"}
          onShowWelcome={help.showWelcome}
        />
      </TooltipProvider>
      <Toaster />
    </TabKeysContext>
  );
}

/** Traffic lights, the tabs (icon and name), then Help and Settings. The drag region. */
function AppHeader({
  onOpenHelp,
  onOpenSettings,
}: {
  onOpenHelp: () => void;
  onOpenSettings: () => void;
}) {
  return (
    <header
      data-tauri-drag-region
      className="flex h-12 shrink-0 items-center gap-1.5 px-3 in-data-[window=normal]:pl-20"
    >
      <div data-tauri-drag-region className="flex min-w-0 flex-1 justify-center">
        <TabsList>
          {TABS.map((tab) => (
            <TabsTrigger key={tab.value} value={tab.value} className="px-2.5">
              <Icon icon={tab.icon} strokeWidth={1.8} aria-hidden className="max-[440px]:hidden" />
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
      <HeaderButton label="Help" keys={["?"]} icon={HelpIcon} onClick={onOpenHelp} />
      <HeaderButton
        label="Settings"
        keys="mod+comma"
        icon={SettingsIcon}
        onClick={onOpenSettings}
      />
    </header>
  );
}

function HeaderButton({
  label,
  keys,
  icon,
  onClick,
}: {
  label: string;
  keys: string | readonly string[];
  icon: typeof HelpIcon;
  onClick: () => void;
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        render={<Button variant="secondary" size="icon" aria-label={label} onClick={onClick} />}
      >
        <Icon icon={icon} strokeWidth={1.8} />
      </TooltipTrigger>
      <TooltipContent side="bottom">
        {label}
        <ShortcutKeys keys={keys} />
      </TooltipContent>
    </Tooltip>
  );
}
