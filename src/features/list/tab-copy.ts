/** What each tab is for. The tab intro and Help say the same sentence. */
export const TAB_INTRO = {
  apps: "Quit closes an App the normal way, so it can ask you to save first.",
  ports: "Programs waiting for connections, like a dev server on port 3000; Kill frees the port.",
  processes: "Everything running on your Mac; Kill ends one and asks before anything risky.",
} as const;

/** Each tab as a real-life moment, for Welcome. */
export const TAB_STORY = {
  apps: "The Apps you have open. Quit several at once to clear your desk.",
  ports: "Is something stuck on port 3000? Find it and Kill it in one click.",
  processes: "See what slows your Mac down, by CPU or memory.",
} as const;
