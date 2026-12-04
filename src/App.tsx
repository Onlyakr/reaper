import { useState } from "react";

import { Icon, SettingsIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Toaster } from "@/components/ui/toaster";
import { AppsTab } from "@/features/apps/apps-tab";
import { PortsTab } from "@/features/ports/ports-tab";
import { ProcessesTab } from "@/features/processes/processes-tab";
import { SettingsView } from "@/features/settings/settings-view";
import { useSettingsOpen } from "@/features/settings/use-settings-open";
import { useShortcutFailure } from "@/features/settings/use-shortcut-failure";
import { TabKeysContext, createTabKeysSlot, useKeyboard } from "@/features/keyboard/use-keyboard";
import { hideWindow } from "@/lib/commands";

const TABS = [
  { value: "apps", label: "Apps" },
  { value: "ports", label: "Ports" },
  { value: "processes", label: "Processes" },
] as const;

type TabValue = (typeof TABS)[number]["value"];

export function App() {
  useShortcutFailure();
  const [settingsOpen, setSettingsOpen] = useSettingsOpen();
  const [tab, setTab] = useState<TabValue>("apps");
  const [tabKeys] = useState(createTabKeysSlot);
  useKeyboard({
    slot: tabKeys,
    enabled: !settingsOpen,
    onTab: (index) => setTab(TABS[index].value),
    onEscapeIdle: () => void hideWindow(),
  });

  return (
    <TabKeysContext value={tabKeys}>
      {settingsOpen && <SettingsView onClose={() => setSettingsOpen(false)} />}
      {/* Hidden, not unmounted, so each tab keeps its search and scroll while Settings is open. */}
      <Tabs
        value={tab}
        onValueChange={(value: TabValue) => setTab(value)}
        className="h-full gap-0"
        hidden={settingsOpen}
      >
        <header
          data-tauri-drag-region
          className="relative flex h-12 shrink-0 items-center justify-center px-12 in-data-[window=normal]:pl-20"
        >
          <TabsList className="w-full max-w-64">
            {TABS.map((tab) => (
              <TabsTrigger key={tab.value} value={tab.value} className="text-body">
                {tab.label}
              </TabsTrigger>
            ))}
          </TabsList>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Settings"
            className="absolute right-3"
            onClick={() => setSettingsOpen(true)}
          >
            <Icon icon={SettingsIcon} />
          </Button>
        </header>
        <TabsContent value="apps" className="mx-3 mb-3 min-h-0">
          <AppsTab />
        </TabsContent>
        <TabsContent value="ports" className="mx-3 mb-3 min-h-0">
          <PortsTab />
        </TabsContent>
        <TabsContent value="processes" className="mx-3 mb-3 min-h-0">
          <ProcessesTab />
        </TabsContent>
      </Tabs>
      <Toaster />
    </TabKeysContext>
  );
}
