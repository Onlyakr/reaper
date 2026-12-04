import { useRef, type ReactNode } from "react";

import { Icon } from "@/components/icons";
import { ShortcutKeys } from "@/components/shortcut-keys";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { StatusChip } from "@/features/list/status-chip";
import { STATUS_WORDS, type StatusWord } from "@/features/list/status-words";
import { TAB_INTRO } from "@/features/list/tab-copy";
import { UPDATE_PRIVACY } from "@/features/updates/update-copy";

import { TAB_GUIDE } from "./tabs";

type Keys = string | readonly string[];

/** DESIGN.md "Keyboard", in the order a first-time user needs them. */
function shortcuts(
  openReaper: string,
): readonly { keys: readonly Keys[]; join?: "to" | "or"; does: string }[] {
  return [
    { keys: [openReaper], does: "Open or hide Reaper, from any App" },
    { keys: ["mod+k"], does: "Commands: find any App, Port or Process and act on it" },
    { keys: [["/"], "mod+f"], join: "or", does: "Search" },
    { keys: ["mod+1", "mod+3"], join: "to", does: "Switch tab" },
    { keys: [["↑", "↓"]], does: "Move between rows" },
    {
      keys: ["enter", "mod+period", "right"],
      join: "or",
      does: "Open the row's actions; Return again runs the first one",
    },
    { keys: ["mod+backspace"], does: "Quit or Kill the row at once (Kill asks first)" },
    { keys: ["alt+mod+backspace"], does: "Force Quit" },
    { keys: ["space"], does: "Select a row" },
    { keys: ["mod+a"], does: "Select every row" },
    { keys: ["mod+c"], does: "Copy the row's PID" },
    { keys: ["mod+r"], does: "Refresh" },
    { keys: ["mod+comma"], does: "Settings" },
    { keys: [["?"], "mod+slash"], join: "or", does: "Help" },
    {
      keys: ["escape"],
      does: "Close Commands; in the search, clear it, then go back to the list; then clear the selection; in menu bar only mode, hide Reaper",
    },
  ];
}

/** A section title with its content 8 px below. Sections sit 32 px apart (the DialogBody gap). */
function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="font-semibold text-fg">{title}</h3>
      {children}
    </section>
  );
}

const STATUS_HELP: readonly StatusWord[] = [
  "In front",
  "Hidden",
  "Yours",
  "Needs admin password",
  "Protected",
];

/** What each tab does, what the status words mean, and every shortcut. Built for scanning. */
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
          <DialogTitle className="text-heading">Help</DialogTitle>
        </DialogHeader>
        <DialogBody className="flex flex-col gap-8">
          <Section title="Tabs">
            <ul className="flex flex-col gap-4">
              {TAB_GUIDE.map((tab) => (
                <li key={tab.key} className="flex gap-3">
                  <Icon
                    icon={tab.icon}
                    strokeWidth={1.8}
                    aria-hidden
                    className="mt-px size-4.5 shrink-0 text-fg-muted"
                  />
                  <div className="flex flex-col gap-1">
                    <h4 className="font-medium text-fg">{tab.label}</h4>
                    <p className="text-fg-muted">{TAB_INTRO[tab.key]}</p>
                  </div>
                </li>
              ))}
            </ul>
          </Section>
          <Section title="Status words">
            <dl className="flex flex-col gap-4">
              {STATUS_HELP.map((word) => (
                <div key={word} className="flex flex-col items-start gap-1.5">
                  <dt>
                    <StatusChip word={word} />
                  </dt>
                  <dd className="text-fg-muted">{STATUS_WORDS[word].meaning}</dd>
                </div>
              ))}
            </dl>
          </Section>
          <Section title="Keyboard">
            <table className="w-full">
              <thead className="sr-only">
                <tr>
                  <th scope="col">Keys</th>
                  <th scope="col">What it does</th>
                </tr>
              </thead>
              <tbody>
                {shortcuts(openReaperShortcut).map((row) => (
                  <tr key={row.does}>
                    <td className="w-px py-1.5 pr-4 align-top whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 text-caption text-fg-muted">
                        {row.keys.map((keys, index) => (
                          <span key={index} className="inline-flex items-center gap-1">
                            {index > 0 && row.join}
                            <ShortcutKeys keys={keys} />
                          </span>
                        ))}
                      </span>
                    </td>
                    <td className="py-1.5 align-top text-fg">{row.does}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Section>
          <Section title="Updates and privacy">
            <p className="text-fg-muted">
              {UPDATE_PRIVACY} Turn off "Check for updates automatically" in Settings. Check for
              Updates… is in Commands (<ShortcutKeys keys="mod+k" inline />) and the menu bar menu.
              Updates are signed, and Reaper checks the signature before it installs one.
            </p>
          </Section>
        </DialogBody>
        <DialogFooter className="pt-4">
          <Button variant="ghost" onClick={onShowWelcome}>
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
