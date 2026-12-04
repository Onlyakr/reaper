import { getSettings, type TextSize } from "@/lib/commands";

/** Marks the page with the Text size, so src/index.css scales the type tokens. */
export function markTextSize(size: TextSize) {
  if (size === "large") document.documentElement.dataset.textSize = "large";
  else delete document.documentElement.dataset.textSize;
}

export function syncTextSize() {
  void getSettings().then(
    (settings) => markTextSize(settings.textSize),
    () => undefined,
  );
}
