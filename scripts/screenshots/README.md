# Site screenshots

`capture.mjs` renders the real Reaper UI from `src/` in headless Google Chrome against demo data (`tauri-mock.ts`, ported from `src-tauri/src/demo.rs`) and writes the landing page's screenshots to `site/public/screens/` as WebP (dark mode, 480 x 640 at 2x): Apps, Ports with node on port 3000 focused, the Kill confirm, the row showing Ended, Processes, and the ⌘K palette with `3000` typed. App icons come from the demo Apps installed on the Mac that runs it; a missing App keeps its monogram. The native app is never launched.

Re-run for each release that changes the UI. playwright-core stays out of the app's dependencies, so install it in a scratch folder:

```sh
mkdir -p .scratch/pw && (cd .scratch/pw && echo '{"private":true}' > package.json && pnpm add playwright-core)
node scripts/screenshots/capture.mjs .scratch/pw
```

Needs Google Chrome in /Applications and `cwebp` (`brew install webp`). The script starts its own dev server on port 5397.

## Live demo for the site

`build-demo.mjs` builds the same UI on the same mock, plus `demo/driver.ts` (a scripted tour: type 3000, Kill node, then Quit 2 Apps, in a loop), into `site/public/demo/` with relative URLs. The site plays it in an iframe and starts or pauses it with `postMessage`. Run it from the repo root after UI changes, and commit the output:

```sh
node scripts/screenshots/build-demo.mjs
```
