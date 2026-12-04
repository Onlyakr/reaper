// App icons for the demo Apps (src-tauri/src/demo.rs), taken from the Apps installed on this Mac as
// 64 px PNG data URLs. An App missing here, or one whose icon lives only in an asset catalog, keeps
// the monogram the real app shows when it has no icon.
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const DEMO_APPS = ["Figma", "Music", "Notes", "Safari", "Slack", "Xcode"];
const APP_DIRS = [
  "/Applications",
  "/System/Applications",
  "/System/Cryptexes/App/System/Applications",
];

export function appIcons() {
  const tmp = mkdtempSync(join(tmpdir(), "reaper-icons-"));
  const icons = {};
  for (const name of DEMO_APPS) {
    const app = APP_DIRS.map((d) => join(d, `${name}.app`)).find(existsSync);
    if (!app) continue;
    try {
      const plist = join(app, "Contents/Info.plist");
      let file = execFileSync("/usr/libexec/PlistBuddy", ["-c", "Print :CFBundleIconFile", plist])
        .toString()
        .trim();
      if (!file.endsWith(".icns")) file += ".icns";
      const icns = join(app, "Contents/Resources", file);
      if (!existsSync(icns)) continue;
      const png = join(tmp, `${name}.png`);
      execFileSync("sips", ["-s", "format", "png", "-Z", "64", icns, "--out", png], {
        stdio: "ignore",
      });
      icons[name] = `data:image/png;base64,${readFileSync(png).toString("base64")}`;
    } catch {
      // No CFBundleIconFile: keep the monogram.
    }
  }
  rmSync(tmp, { recursive: true, force: true });
  return icons;
}
