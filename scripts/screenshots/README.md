# Site screenshots

`capture.mjs` renders the real Reaper UI from `src/` in headless Google Chrome against demo data (`tauri-mock.ts`, ported from `src-tauri/src/demo.rs`) and writes the landing page's screenshots to `site/public/screens/` as WebP (dark mode, 480 x 640 at 2x): Apps, Ports with node on port 3000 focused, the Kill confirm, the row showing Ended, Processes, and the ⌘K palette with `3000` typed. App icons come from the demo Apps installed on the Mac that runs it; a missing App keeps its monogram. The native app is never launched.

Re-run for each release that changes the UI. playwright-core stays out of the app's dependencies, so install it in a scratch folder:

```sh
mkdir -p .scratch/pw && (cd .scratch/pw && echo '{"private":true}' > package.json && pnpm add playwright-core)
node scripts/screenshots/capture.mjs .scratch/pw
```

Needs Google Chrome in /Applications and `cwebp` (`brew install webp`). The script starts its own dev server on port 5397.
