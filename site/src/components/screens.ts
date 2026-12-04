/** Screenshots of the real app (scripts/screenshots), 480 x 640 at 2x. */
export const SCREEN_W = 480;
export const SCREEN_H = 640;

export type Screen = "apps" | "ports" | "processes" | "confirm" | "ended" | "palette";

export const screenSrc = (name: Screen) => `/screens/${name}.webp`;
