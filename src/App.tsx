import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Toaster } from "@/components/ui/toaster";
import { AppsTab } from "@/features/apps/apps-tab";
import { PortsTab } from "@/features/ports/ports-tab";

const TABS = [
  { value: "apps", label: "Apps" },
  { value: "ports", label: "Ports" },
  { value: "processes", label: "Processes" },
] as const;

const PLACEHOLDER_TABS = ["processes"] as const;

export function App() {
  return (
    <Tabs defaultValue="apps" className="h-full gap-0">
      <header
        data-tauri-drag-region
        className="flex h-13 shrink-0 items-center justify-center pl-18 pr-4"
      >
        <TabsList className="w-full max-w-64">
          {TABS.map((tab) => (
            <TabsTrigger key={tab.value} value={tab.value} className="text-body">
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>
      </header>
      <TabsContent value="apps" className="mx-3 mb-3 min-h-0">
        <AppsTab />
      </TabsContent>
      <TabsContent value="ports" className="mx-3 mb-3 min-h-0">
        <PortsTab />
      </TabsContent>
      {PLACEHOLDER_TABS.map((value) => (
        <TabsContent
          key={value}
          value={value}
          className="mx-3 mb-3 flex items-center justify-center rounded-panel border bg-surface text-body text-fg-muted"
        >
          Nothing here yet
        </TabsContent>
      ))}
      <Toaster />
    </Tabs>
  );
}
