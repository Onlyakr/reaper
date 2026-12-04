import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

import { STATUS_WORDS, type StatusTone, type StatusWord } from "./status-words";

const DOT: Record<StatusTone, string> = {
  success: "bg-success",
  warning: "bg-warning",
  neutral: "bg-fg-subtle",
};

/**
 * A status as a word with a small dot: In front, Hidden, Yours, Needs admin password, Protected.
 * Hovering explains the word; Help says the same, and a row's VoiceOver label reads the word.
 */
export function StatusChip({ word }: { word: StatusWord }) {
  const { tone, meaning } = STATUS_WORDS[word];
  return (
    <Tooltip>
      <TooltipTrigger
        render={<span />}
        className="inline-flex h-4.5 shrink-0 items-center gap-1.5 rounded-full border bg-raised px-1.5 font-sans text-caption leading-none text-fg"
      >
        <span aria-hidden className={`size-1.5 shrink-0 rounded-full ${DOT[tone]}`} />
        {word}
      </TooltipTrigger>
      <TooltipContent className="block max-w-60">
        <span className="font-medium">{word}:</span> {meaning}
      </TooltipContent>
    </Tooltip>
  );
}
