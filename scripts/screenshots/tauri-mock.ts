// Browser stand-in for @tauri-apps/api/{core,event,window}, used only to capture the site's
// screenshots (see README.md here). Data ported from src-tauri/src/demo.rs; App icons are passed in
// by capture.mjs as PNG data URLs taken from the Apps installed on the Mac that runs it.

type Access = "own" | "foreign" | "protected";
const DEMO_UID = 501;
const END_DELAY_MS = 400;
const PROTECTED_NAMES = ["launchd", "kernel_task", "WindowServer", "loginwindow"];

const APPS = [
  [1450, "Figma", "com.figma.Desktop", false, false],
  [1088, "Music", "com.apple.Music", false, true],
  [734, "Notes", "com.apple.Notes", false, false],
  [612, "Safari", "com.apple.Safari", false, false],
  [1377, "Slack", "com.tinyspeck.slackmacgap", false, true],
  [1203, "Xcode", "com.apple.dt.Xcode", true, false],
] as const;

const PORTS = [
  [22, "*", 1],
  [3000, "127.0.0.1", 4821],
  [5173, "::1", 4907],
  [5432, "127.0.0.1", 902],
  [8021, "127.0.0.1", 455],
] as const;

const PROCESSES: [number, string, number, number, number][] = [
  [0, "kernel_task", 0, 4.1, 412],
  [1, "launchd", 0, 0.0, 12],
  [157, "WindowServer", 88, 9.8, 690],
  [322, "mds_stores", 0, 1.6, 96],
  [455, "ftp-proxy", 0, 0.0, 3],
  [612, "Safari", DEMO_UID, 6.2, 820],
  [734, "Notes", DEMO_UID, 0.3, 210],
  [902, "postgres", DEMO_UID, 0.4, 48],
  [1088, "Music", DEMO_UID, 0.8, 260],
  [1203, "Xcode", DEMO_UID, 14.7, 2150],
  [1377, "Slack", DEMO_UID, 3.1, 540],
  [1450, "Figma", DEMO_UID, 22.4, 1320],
  [4821, "node", DEMO_UID, 1.9, 180],
  [4907, "node", DEMO_UID, 38.5, 410],
  [5013, "zsh", DEMO_UID, 0.0, 4],
];

const ended = new Set<number>();

function userName(uid: number): string | null {
  return uid === 0 ? "root" : uid === 88 ? "_windowserver" : uid === DEMO_UID ? "demo" : null;
}

function protectedReason(pid: number, name: string): string | null {
  if (pid === 0) return "PID 0 is the kernel, a Protected Process";
  if (pid === 1) return "PID 1 is launchd, a Protected Process";
  if (PROTECTED_NAMES.includes(name)) return `${name} is a Protected Process macOS needs to run`;
  return null;
}

function access(pid: number, name: string, uid: number): Access {
  if (protectedReason(pid, name)) return "protected";
  return uid === DEMO_UID ? "own" : "foreign";
}

interface CaptureInit {
  icons?: Record<string, string>;
  settings?: object;
}
const init = (window as unknown as { __captureInit?: CaptureInit }).__captureInit ?? {};
const icons = init.icons ?? {};

const settings = {
  launchAtLogin: false,
  shortcut: { shortcut: "alt+super+KeyK", label: "⌥⌘K", error: null as string | null },
  gracePeriodSecs: 3,
  menuBarOnly: false,
  welcomeDone: false,
  soundEffects: false,
  textSize: "default" as "default" | "large",
};

Object.assign(settings, init.settings ?? {});

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function end(pid: number) {
  await sleep(END_DELAY_MS);
  const row = PROCESSES.find((p) => p[0] === pid);
  if (!row) return { kind: "refused", reason: "it is not in the demo data" };
  const reason = protectedReason(row[0], row[1]);
  if (reason) return { kind: "refused", reason };
  if (ended.has(pid)) return { kind: "failed", reason: "the Process already ended" };
  ended.add(pid);
  return { kind: "ended" };
}

const compareNames = (a: string, b: string) =>
  a.toLowerCase() < b.toLowerCase()
    ? -1
    : a.toLowerCase() > b.toLowerCase()
      ? 1
      : a < b
        ? -1
        : a > b
          ? 1
          : 0;

export async function invoke<T>(cmd: string, args: Record<string, unknown> = {}): Promise<T> {
  return (await handle(cmd, args)) as T;
}

async function handle(cmd: string, args: Record<string, unknown>): Promise<unknown> {
  switch (cmd) {
    case "list_apps":
      return APPS.filter((a) => !ended.has(a[0])).map(([pid, name, bundleId, active, hidden]) => ({
        pid,
        name,
        bundleId,
        icon: icons[name] ?? null,
        active,
        hidden,
      }));
    case "quit_app":
    case "kill_process":
      return end(args.pid as number);
    // The real app shows a "Demo" chip in demo mode; the site's screenshots leave it out.
    case "is_demo_mode":
      return false;
    case "list_listening_ports":
      return PORTS.filter((p) => !ended.has(p[2])).map(([port, address, pid]) => {
        const row = PROCESSES.find((p) => p[0] === pid)!;
        const acc = access(row[0], row[1], row[2]);
        return {
          port,
          address,
          pid,
          processName: row[1],
          user: userName(row[2]),
          uid: row[2],
          access: acc,
          protectedReason: acc === "protected" ? protectedReason(row[0], row[1]) : null,
        };
      });
    case "list_processes": {
      await sleep(200);
      const sort = args.sort as string;
      const rows = PROCESSES.filter((p) => !ended.has(p[0])).sort((a, b) => {
        const k =
          sort === "cpu" ? b[3] - a[3] : sort === "memory" ? b[4] - a[4] : compareNames(a[1], b[1]);
        return k || a[0] - b[0];
      });
      return rows
        .slice(0, Math.min(args.limit as number, 1000))
        .map(([pid, name, uid, cpu, mb]) => {
          const acc = access(pid, name, uid);
          return {
            pid,
            name,
            user: userName(uid),
            uid,
            cpu,
            memory: mb * 1024 * 1024,
            access: acc,
            protectedReason: acc === "protected" ? protectedReason(pid, name) : null,
          };
        });
    }
    case "shortcut_status":
      return settings.shortcut;
    case "set_shortcut_recording":
    case "hide_window":
      return null;
    case "get_settings":
      return { ...settings };
    case "set_launch_at_login":
      settings.launchAtLogin = args.enabled as boolean;
      return { ...settings };
    case "set_shortcut":
      settings.shortcut = {
        shortcut: args.shortcut as string,
        label: args.shortcut as string,
        error: null,
      };
      return { ...settings };
    case "set_grace_period":
      settings.gracePeriodSecs = args.secs as number;
      return { ...settings };
    case "set_menu_bar_only":
      settings.menuBarOnly = args.enabled as boolean;
      return { ...settings };
    case "set_welcome_done":
      settings.welcomeDone = args.done as boolean;
      return { ...settings };
    case "set_sound_effects":
      settings.soundEffects = args.enabled as boolean;
      return { ...settings };
    case "set_text_size":
      settings.textSize = args.size as "default" | "large";
      return { ...settings };
    default:
      console.error(`[screenshots] unmocked invoke: ${cmd}`);
      throw new Error(`unmocked command ${cmd}`);
  }
}

export type UnlistenFn = () => void;

type Handler = (event: { payload: unknown }) => void;
const handlers = new Map<string, Set<Handler>>();
const FOCUS = "\0focus";

function subscribe(event: string, handler: Handler): UnlistenFn {
  const set = handlers.get(event) ?? new Set<Handler>();
  handlers.set(event, set);
  set.add(handler);
  return () => set.delete(handler);
}

const emit = (event: string, payload: unknown = null) =>
  handlers.get(event)?.forEach((handler) => handler({ payload }));

export async function listen(event: string, handler: Handler): Promise<UnlistenFn> {
  return subscribe(event, handler);
}

export function getCurrentWindow() {
  return {
    onFocusChanged: async (handler: Handler): Promise<UnlistenFn> => subscribe(FOCUS, handler),
  };
}

/** For the site's live demo (demo/driver.ts): bring every ended Target back and reload the lists. */
export function resetDemo() {
  ended.clear();
  emit("apps-changed");
  emit(FOCUS, true);
}
