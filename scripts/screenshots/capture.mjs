// Renders the real Reaper UI (src/) headless against demo data and saves the site's screenshots.
// Usage: node scripts/screenshots/capture.mjs <dir that holds node_modules/playwright-core> [out dir]
// Needs Google Chrome and cwebp. See README.md in this folder.
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const [pwDir, outArg] = process.argv.slice(2);
if (!pwDir) {
  console.error("usage: node scripts/screenshots/capture.mjs <playwright-core dir> [out dir]");
  process.exit(1);
}
const repo = fileURLToPath(new URL("../..", import.meta.url));
const out = outArg ?? join(repo, "site/public/screens");
const { chromium } = createRequire(join(pwDir, "x.js"))("playwright-core");
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const APP_URL = "http://localhost:5397/";

// The demo Apps (src-tauri/src/demo.rs). An App missing on this Mac, or one whose icon lives only
// in an asset catalog, keeps the monogram the real app shows when it has no icon.
const DEMO_APPS = ["Figma", "Music", "Notes", "Safari", "Slack", "Xcode"];
const APP_DIRS = [
  "/Applications",
  "/System/Applications",
  "/System/Cryptexes/App/System/Applications",
];

function appIcons() {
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

async function waitForServer() {
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(APP_URL)).ok) return;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`dev server did not start on ${APP_URL}`);
}

const icons = appIcons();
console.log(`icons: ${Object.keys(icons).join(", ") || "none"}`);

const server = spawn("vp", ["dev", "--config", "scripts/screenshots/vite.config.ts"], {
  cwd: repo,
  stdio: ["ignore", "ignore", "inherit"],
  detached: true,
});
// vp starts Vite as a child; end the whole group.
const stopServer = () => {
  try {
    if (server.pid) process.kill(-server.pid, "SIGTERM");
  } catch {
    // already gone
  }
};
const browser = await chromium.launch({ executablePath: CHROME, headless: true });

try {
  await waitForServer();
  mkdirSync(out, { recursive: true });

  const errors = [];
  // A fresh context per page: a second page in one context gets no animation frames headless.
  async function open({ fakeClock = false } = {}) {
    const ctx = await browser.newContext({
      viewport: { width: 480, height: 640 },
      deviceScaleFactor: 2,
      colorScheme: "dark",
    });
    await ctx.addInitScript(
      (init) => {
        window.__captureInit = init;
      },
      { icons, settings: { welcomeDone: true } },
    );
    const page = await ctx.newPage();
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    page.on("pageerror", (e) => errors.push(e.message));
    // A fake clock, so the "Ended" check (on screen for 450 ms) can be held still for its shot.
    if (fakeClock) await page.clock.install();
    await page.goto(APP_URL);
    await page.waitForSelector("[data-row]");
    await page.mouse.move(0, 0);
    await page.waitForTimeout(600);
    return page;
  }
  // The site serves WebP: a PNG per shot, then cwebp.
  const shot = async (page, name) => {
    const png = join(out, `${name}.png`);
    await page.screenshot({ path: png });
    execFileSync("cwebp", ["-quiet", "-q", "88", "-m", "6", png, "-o", join(out, `${name}.webp`)]);
    rmSync(png);
  };
  const focusedText = (page) => page.evaluate(() => document.activeElement?.textContent ?? "");

  let page = await open();
  await shot(page, "apps");
  await page.context().close();

  page = await open({ fakeClock: true });

  await page.keyboard.press("Meta+2");
  await page.waitForTimeout(400);
  for (let i = 0; i < 6 && !(await focusedText(page)).includes("3000"); i++) {
    await page.keyboard.press("ArrowDown");
  }
  await page.waitForTimeout(300);
  await shot(page, "ports");

  await page.keyboard.press("Meta+Backspace");
  await page.waitForSelector("[role='alertdialog']");
  await page.waitForTimeout(400);
  await shot(page, "confirm");

  // Focus starts on Cancel; Tab moves to Kill. Then step the paused clock frame by frame until the
  // check has drawn (120 ms delay + 240 ms), before the row collapses at 450 ms.
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000);
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  const ended = page.getByText("Ended", { exact: true });
  let since = -1;
  for (let i = 0; i < 200 && since < 400; i++) {
    await page.clock.runFor(16);
    await page.waitForTimeout(8);
    if (since >= 0) since += 16;
    else if (await ended.isVisible()) since = 0;
  }
  if (since < 0) throw new Error("the Ended check never showed");
  await shot(page, "ended");
  await page.context().close();

  page = await open();
  await page.keyboard.press("Meta+3");
  await page.waitForTimeout(800);
  await shot(page, "processes");

  await page.keyboard.press("Meta+k");
  await page.waitForSelector("[role='dialog'] input");
  await page.waitForTimeout(250);
  await page.locator("[role='dialog'] input").pressSequentially("3000");
  await page.waitForTimeout(400);
  await shot(page, "palette");
  await page.context().close();

  if (errors.length) console.warn(`console errors:\n${errors.join("\n")}`);
  console.log(`saved to ${out}`);
} finally {
  await browser.close();
  stopServer();
}
