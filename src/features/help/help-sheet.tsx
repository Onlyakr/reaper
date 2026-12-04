import { useRef, type ReactNode } from "react";

import { Icon } from "@/components/icons";
import { ShortcutKeys } from "@/components/shortcut-keys";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { AccessChip } from "@/features/kill/kill-row-action";
import { TAB_INTRO } from "@/features/list/tab-copy";

import { TAB_GUIDE } from "./tabs";

type Keys = string | readonly string[];

/** DESIGN.md "Keyboard", in the order a first-time user needs them. */
function shortcuts(
  openReaper: string,
): readonly { keys: readonly Keys[]; join?: "to" | "or"; does: string }[] {
  return [
    { keys: [openReaper], does: "Open or hide Reaper, from any App" },
    { keys: ["mod+1", "mod+3"], join: "to", does: "Go to Apps, Ports or Processes" },
    { keys: ["mod+f"], does: "Search" },
    { keys: [["↑", "↓"]], does: "Move between rows" },
    { keys: ["space"], does: "Select a row" },
    { keys: ["mod+backspace"], does: "Quit the App or Kill the Process" },
    { keys: ["alt+mod+backspace"], does: "Force Quit the App" },
    { keys: ["mod+r"], does: "Refresh the list" },
    { keys: ["mod+comma"], does: "Settings" },
    { keys: [["?"], "mod+slash"], join: "or", does: "Help" },
    {
      keys: ["escape"],
      does: "Clear the search, then the selection, then close Reaper in menu bar only mode",
    },
  ];
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2 pb-4">
      <h3 className="text-caption font-semibold tracking-wide text-fg-muted uppercase">{title}</h3>
      {children}
    </section>
  );
}

/** What each tab does, what the status words mean, and every shortcut. */
export function HelpSheet({
  open,
  onOpenChange,
  openReaperShortcut,
  onShowWelcome,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The ⌥⌘K shortcut as set in Settings, e.g. "alt+super+KeyK". */
  openReaperShortcut: string;
  onShowWelcome: () => void;
}) {
  const doneRef = useRef<HTMLButtonElement>(null);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* Focus Done, at the bottom, so the sheet opens scrolled to the top. */}
      <DialogContent initialFocus={doneRef}>
        <DialogHeader>
          <DialogTitle>Help</DialogTitle>
          <DialogDescription>
            What each tab does, what the status words mean, and every shortcut.
          </DialogDescription>
        </DialogHeader>
        <DialogBody>
          <Section title="Tabs">
            <ul className="flex flex-col gap-2">
              {TAB_GUIDE.map((tab) => (
                <li key={tab.key} className="flex gap-3 rounded-panel border bg-raised p-3">
                  <Icon
                    icon={tab.icon}
                    strokeWidth={1.8}
                    aria-hidden
                    className="mt-px size-4.5 shrink-0"
                  />
                  <div>
                    <h4 className="font-semibold text-fg">{tab.label}</h4>
                    <p className="text-fg-muted">{TAB_INTRO[tab.key]}</p>
                  </div>
                </li>
              ))}
            </ul>
          </Section>
          <Section title="Status words">
            <p className="text-fg-muted">On Ports and Processes, each row says who may end it.</p>
            <dl className="flex flex-col gap-1 [&>dd]:mb-2 [&>dd]:last:mb-0">
              <dt>
                <AccessChip access="own" />
              </dt>
              <dd className="text-fg-muted">You started it. Kill ends it right away.</dd>
              <dt>
                <AccessChip access="foreign" />
              </dt>
              <dd className="text-fg-muted">
                Another user runs it, often macOS itself. Kill as admin asks for your password in
                macOS's own dialog; Reaper never sees it.
              </dd>
              <dt>
                <AccessChip access="protected" />
              </dt>
              <dd className="text-fg-muted">
                macOS needs it to run, so Reaper never ends it. The lock says why.
              </dd>
            </dl>
          </Section>
          <Section title="Keyboard">
            <table className="w-full border-separate border-spacing-y-1.5">
              <thead className="sr-only">
                <tr>
                  <th scope="col">Keys</th>
                  <th scope="col">What it does</th>
                </tr>
              </thead>
              <tbody>
                {shortcuts(openReaperShortcut).map((row) => (
                  <tr key={row.does}>
                    <td className="w-px pr-3 align-top whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 text-caption text-fg-muted">
                        {row.keys.map((keys, index) => (
                          <span key={index} className="inline-flex items-center gap-1">
                            {index > 0 && row.join}
                            <ShortcutKeys keys={keys} />
                          </span>
                        ))}
                      </span>
                    </td>
                    <td className="text-fg">{row.does}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Section>
        </DialogBody>
        <DialogFooter>
          <Button variant="secondary" onClick={onShowWelcome}>
            Show welcome again
          </Button>
          <DialogClose ref={doneRef} render={<Button />}>
            Done
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
