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
  const status: { tone: StatusTone; meaning: string; short?: string } = STATUS_WORDS[word];
  const { tone, meaning, short } = status;
  return (
    <Tooltip>
      <TooltipTrigger
        render={<span />}
        className="inline-flex h-4.5 shrink-0 items-center gap-1.5 rounded-full border bg-raised px-1.5 font-sans text-caption leading-none text-fg"
      >
        <span aria-hidden className={`size-1.5 shrink-0 rounded-full ${DOT[tone]}`} />
        {short === undefined ? (
          word
        ) : (
          // In a row's secondary line (a container) shorter than the whole word and a PID.
          <>
            <span className="@max-[19em]:hidden">{word}</span>
            <span className="hidden @max-[19em]:inline">{short}</span>
          </>
        )}
      </TooltipTrigger>
      <TooltipContent className="block max-w-60">
        <span className="font-medium">{word}:</span> {meaning}
      </TooltipContent>
    </Tooltip>
  );
}
