# Reaper site

The landing page, a small standalone Vite + React + Tailwind v4 app. It is its own pnpm package (own lockfile and `pnpm-workspace.yaml`), apart from the app, so Vercel can build it from this folder alone without the Tauri toolchain.

```sh
pnpm install
pnpm dev      # local preview
pnpm build    # typecheck, then static build to dist/
```

- Download links: one constant, `VERSION` (and `PRERELEASE`) in `src/links.ts`. Change it per release.
- Pages: `/` (index.html) and `/install/` (install/index.html), a Vite multi-page build, so any static host serves both.
- App screenshots in `public/screens/`: regenerate with `scripts/screenshots/` at the repo root.
- Live demo in `public/demo/`: the app's real UI on demo data with a scripted tour, played in the hero's window. It is a build of `src/` from the repo root, committed here because Vercel builds `site/` alone, without the app's toolchain. Rebuild it when the UI changes: `node scripts/screenshots/build-demo.mjs` (repo root), then `node scripts/capture.mjs <dir> assets` here for its stills (`hero-demo*.webp`).
- `public/hero-chrome.webp` (the still hero for Reduce Motion and no WebGL) and `public/og.png`: after `pnpm build`, run `node scripts/capture.mjs <playwright-core dir> assets`. `node scripts/capture.mjs <dir> preview <out>` writes full-page captures (home at 1440 and 390, install) and a 25 s scroll video for review.
- Vercel: Root Directory `site`, framework Vite; `vercel.json` sets the install and build commands.
