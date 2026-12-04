import type { StatusWord } from "@/features/list/status-words";
import type { Access } from "@/lib/commands";

/** The status word for who owns a Process, as its chip shows it and VoiceOver reads it. */
export const ACCESS_WORD: Record<Access, StatusWord> = {
  own: "Yours",
  foreign: "Needs admin password",
  protected: "Protected",
};
