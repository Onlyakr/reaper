/** What each tab is for. The tab intro and Help say the same sentence. */
export const TAB_INTRO = {
  apps: "Apps that are open now. Quit closes an App the normal way, so it can ask you to save first.",
  ports:
    "Programs waiting for connections on a port, like a dev server on 3000. Kill ends the program so the port is free again.",
  processes:
    "Everything running on your Mac, sorted by what uses the most. Kill ends a Process; Reaper asks before anything risky.",
} as const;

/** Each tab as a real-life moment, for Welcome. */
export const TAB_STORY = {
  apps: "The Apps you have open. Quit several at once to clear your desk.",
  ports: "Is something stuck on port 3000? Find it and Kill it in one click.",
  processes: "See what slows your Mac down, by CPU or memory.",
} as const;
