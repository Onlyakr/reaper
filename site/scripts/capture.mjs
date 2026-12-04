// Renders the site's generated images, and preview captures for review, with headless Chrome.
// Usage (after `pnpm build`):
//   node scripts/capture.mjs <playwright-core dir> assets          -> public/hero-chrome.webp, public/og.png,
//                                                                     public/screens/hero-demo(-narrow).webp
//   node scripts/capture.mjs <playwright-core dir> preview <out>   -> desktop.png, mobile.png, install.png, site.mp4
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

/** The live demo's first frame, shown before it loads and under Reduce Motion (live-demo.tsx). */
async function posters() {
  for (const [name, width, height] of [
    ["hero-demo", 880, 560],
    ["hero-demo-narrow", 440, 600],
  ]) {
    const ctx = await browser.newContext({
      viewport: { width, height },
      deviceScaleFactor: 2,
      colorScheme: "dark",
    });
    const page = await ctx.newPage();
    await page.goto(`${SITE_URL}demo/`);
    await page.waitForSelector("[data-row]");
    await page.waitForTimeout(800);
    const png = join(site, `public/screens/${name}.png`);
    await page.screenshot({ path: png });
    execFileSync("cwebp", [
      "-quiet",
      "-q",
      "86",
      "-m",
      "6",
      png,
      "-o",
      png.replace(/png$/, "webp"),
    ]);
    rmSync(png);
    await ctx.close();
  }
}

async function assets() {
  await posters();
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

/**
 * A full-page image made of viewport shots stacked top to bottom. Taller viewports or Chrome's own
 * full-page capture would change every vh-based size (the pinned features) and the sticky footer.
 */
async function stitch(page, file, height) {
  const total = await page.evaluate(() => document.documentElement.scrollHeight);
  const tiles = [];
  for (let top = 0, i = 0; top < total; top += height, i++) {
    const y = Math.min(top, total - height);
    await page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), y);
    // The sticky nav would repeat on every tile; it shows once, on the first.
    await page.evaluate((hide) => {
      const nav = document.querySelector("nav")?.parentElement;
      if (nav) nav.style.visibility = hide ? "hidden" : "";
    }, i > 0);
    await page.waitForTimeout(900);
    const tile = `${file}.${i}.png`;
    await page.screenshot({ path: tile });
    tiles.push({ tile, crop: top - y });
  }
  const inputs = tiles.flatMap(({ tile }) => ["-i", tile]);
  const filters = tiles.map(
    ({ crop }, i) => `[${i}]crop=iw:ih-${crop}*ih/${height}:0:${crop}*ih/${height}[t${i}]`,
  );
  const chain = `${filters.join(";")};${tiles.map((_, i) => `[t${i}]`).join("")}vstack=inputs=${tiles.length}`;
  if (tiles.length === 1) execFileSync("cp", [tiles[0].tile, file]);
  else
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", ...inputs, "-filter_complex", chain, file]);
  tiles.forEach(({ tile }) => rmSync(tile));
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
        // Only the images on show: each breakpoint hides the other's copies of the screenshots.
        .filter((i) => i.getClientRects().length > 0)
        .filter((i) => !i.complete || i.naturalWidth === 0 || !i.getAttribute("width"))
        .map((i) => i.src),
    );
    console.log(
      `${name}: horizontal overflow ${overflow}px, images missing or unsized: ${badImages.length ? badImages.join(", ") : "none"}`,
    );
    await stitch(page, join(out, `${name}.png`), height);
    await ctx.close();
  }

  for (const [name, width, height, dpr] of [["install", 1440, 900, 1]]) {
    const ctx = await browser.newContext({
      viewport: { width, height },
      deviceScaleFactor: dpr,
      colorScheme: "dark",
    });
    const page = await ctx.newPage();
    page.on("console", (m) => m.type() === "error" && errors.push(`${name}: ${m.text()}`));
    page.on("pageerror", (e) => errors.push(`${name}: ${e.message}`));
    const res = await page.goto(`${SITE_URL}install/`, { waitUntil: "networkidle" });
    console.log(
      `install: HTTP ${res?.status()}, h1 "${await page.locator("h1").getAttribute("aria-label")}"`,
    );
    await page.waitForTimeout(1500);
    await showAll(page);
    await stitch(page, join(out, `${name}.png`), height);
    await ctx.close();
  }

  // About 25 s: the hero and its live demo playing a full loop, then a smooth scroll through the
  // pinned features, the steps and the strip to the footer.
  const videoDir = join(out, "video");
  rmSync(videoDir, { recursive: true, force: true });
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    colorScheme: "dark",
    recordVideo: { dir: videoDir, size: { width: 1280, height: 800 } },
  });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(`video: ${e.message}`));
  await page.goto(SITE_URL);
  await page.mouse.move(640, 300);
  await page.waitForTimeout(2500);
  // Scrolls in the page on its own clock (headless wheel events run slower than real time).
  const scrollTo = (top, ms) =>
    page.evaluate(
      ([top, ms]) =>
        new Promise((done) => {
          const from = window.scrollY;
          const start = performance.now();
          const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
          const step = (now) => {
            const t = Math.min(1, (now - start) / ms);
            window.scrollTo({ top: from + (top - from) * ease(t), behavior: "instant" });
            if (t < 1) requestAnimationFrame(step);
            else done();
          };
          requestAnimationFrame(step);
        }),
      [top, ms],
    );
  await scrollTo(380, 1200);
  await page.waitForTimeout(8000);
  const height = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  await scrollTo(height, 13000);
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
