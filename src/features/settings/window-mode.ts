import { getSettings } from "@/lib/commands";

/**
 * Marks the page with the window mode, so headers leave room for the traffic lights only in a
 * normal window (`in-data-[window=normal]:`). index.html starts as "normal", the default mode.
 */
export function markWindowMode(menuBarOnly: boolean) {
  document.documentElement.dataset.window = menuBarOnly ? "menu-bar" : "normal";
}

export function syncWindowMode() {
  void getSettings().then(
    (settings) => markWindowMode(settings.menuBarOnly),
    () => undefined,
  );
}
