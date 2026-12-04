// Renders the site's generated images, and preview captures for review, with headless Chrome.
// Usage (after `pnpm build`):
//   node scripts/capture.mjs <playwright-core dir> assets          -> public/hero-chrome.webp, public/og.png
//   node scripts/capture.mjs <playwright-core dir> preview <out>   -> desktop.png, mobile.png, site.mp4
// Needs Google Chrome, cwebp (assets) and ffmpeg (preview).
import { execFileSync, spawn } from "node:child_process";
import { mkdirSync, readdirSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const [pwDir, mode, outArg] = process.argv.slice(2);
if (!pwDir || !["assets", "preview"].includes(mode) || (mode === "preview" && !outArg)) {
  console.error("usage: node scripts/capture.mjs <playwright-core dir> assets | preview <out dir>");
  process.exit(1);
}
const site = fileURLToPath(new URL("..", import.meta.url));
const { chromium } = createRequire(join(pwDir, "x.js"))("playwright-core");
const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const PORT = 4398;
const SITE_URL = `http://localhost:${PORT}/`;

const server = spawn("pnpm", ["exec", "vite", "preview", "--port", String(PORT), "--strictPort"], {
  cwd: site,
  stdio: "ignore",
  detached: true,
});
const stopServer = () => {
  try {
    if (server.pid) process.kill(-server.pid, "SIGTERM");
  } catch {
    // already gone
  }
};

async function waitForServer() {
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(SITE_URL)).ok) return;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`preview server did not start on ${SITE_URL}`);
}

// Software WebGL, so the chrome renders the same on any Mac.
const browser = await chromium.launch({
  executablePath: CHROME,
  headless: true,
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
});

async function assets() {
  const ctx = await browser.newContext({
    viewport: { width: 1600, height: 1000 },
    colorScheme: "dark",
  });
  const page = await ctx.newPage();
  await page.goto(SITE_URL);
  await page.waitForSelector("[data-chrome] canvas");
  await page.waitForTimeout(3500);
  const hero = page.locator("header#top");
  const tmp = join(site, "public/hero-chrome.png");
  // The still frame for Reduce Motion: the chrome alone, without the veil or the content.
  await page.addStyleTag({
    content: "header#top > :not([data-chrome]), [data-veil] { visibility: hidden !important; }",
  });
  await page.locator("[data-chrome]").screenshot({ path: tmp });
  execFileSync("cwebp", [
    "-quiet",
    "-q",
    "80",
    "-resize",
    "1600",
    "0",
    tmp,
    "-o",
    join(site, "public/hero-chrome.webp"),
  ]);
  rmSync(tmp);
  await ctx.close();

  const og = await browser.newContext({
    viewport: { width: 1200, height: 630 },
    colorScheme: "dark",
    deviceScaleFactor: 1,
  });
  const ogPage = await og.newPage();
  await ogPage.goto(SITE_URL);
  await ogPage.waitForSelector("[data-chrome] canvas");
  await ogPage.waitForTimeout(3500);
  await ogPage.screenshot({ path: join(site, "public/og.png") });
  await og.close();
  void hero;
}

async function showAll(page) {
  // Scroll the whole page once so every section has faded in.
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < height; y += 400) {
    await page.evaluate((top) => window.scrollTo(0, top), y);
    await page.waitForTimeout(60);
  }
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(800);
}

async function preview(out) {
  mkdirSync(out, { recursive: true });
  const errors = [];
  for (const [name, width, height, dpr] of [
    ["desktop", 1440, 900, 1],
    ["mobile", 390, 844, 2],
  ]) {
    const ctx = await browser.newContext({
      viewport: { width, height },
      deviceScaleFactor: dpr,
      colorScheme: "dark",
    });
    const page = await ctx.newPage();
    page.on("console", (m) => m.type() === "error" && errors.push(`${name}: ${m.text()}`));
    page.on("pageerror", (e) => errors.push(`${name}: ${e.message}`));
    await page.goto(SITE_URL, { waitUntil: "networkidle" });
    await page.waitForTimeout(2500);
    await showAll(page);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    const badImages = await page.evaluate(() =>
      [...document.images]
        .filter((i) => !i.complete || i.naturalWidth === 0 || !i.getAttribute("width"))
        .map((i) => i.src),
    );
    console.log(
      `${name}: horizontal overflow ${overflow}px, images missing or unsized: ${badImages.length ? badImages.join(", ") : "none"}`,
    );
    // Chrome's fullPage capture stitches the sticky reveal footer wrongly; a viewport as tall as the
    // page shows it where it ends up instead.
    const full = await page.evaluate(() => document.documentElement.scrollHeight);
    await page.setViewportSize({ width, height: full });
    await page.waitForTimeout(500);
    await page.screenshot({ path: join(out, `${name}.png`) });
    await ctx.close();
  }

  const videoDir = join(out, "video");
  rmSync(videoDir, { recursive: true, force: true });
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    colorScheme: "dark",
    recordVideo: { dir: videoDir, size: { width: 1280, height: 800 } },
  });
  const page = await ctx.newPage();
  await page.goto(SITE_URL);
  await page.waitForTimeout(3000);
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y <= height; y += 40) {
    await page.mouse.wheel(0, 40);
    await page.waitForTimeout(45);
  }
  await page.waitForTimeout(1500);
  await ctx.close();
  const webm = join(videoDir, readdirSync(videoDir)[0]);
  execFileSync("ffmpeg", [
    "-y",
    "-loglevel",
    "error",
    "-i",
    webm,
    "-c:v",
    "libx264",
    "-pix_fmt",
    "yuv420p",
    "-crf",
    "24",
    join(out, "site.mp4"),
  ]);
  rmSync(videoDir, { recursive: true, force: true });
  console.log(errors.length ? `console errors:\n${errors.join("\n")}` : "console errors: none");
}

try {
  await waitForServer();
  if (mode === "assets") await assets();
  else await preview(outArg);
  console.log("done");
} finally {
  await browser.close();
  stopServer();
}
