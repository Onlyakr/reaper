# Reaper site

The landing page, a small standalone Vite + React + Tailwind v4 app. It is its own pnpm package (own lockfile and `pnpm-workspace.yaml`), apart from the app, so Vercel can build it from this folder alone without the Tauri toolchain.

```sh
pnpm install
pnpm dev      # local preview
pnpm build    # typecheck, then static build to dist/
```

- Download links: one constant, `VERSION` (and `PRERELEASE`) in `src/links.ts`. Change it per release.
- App screenshots in `public/screens/`: regenerate with `scripts/screenshots/` at the repo root.
- `public/hero-chrome.webp` (the still hero for Reduce Motion and no WebGL) and `public/og.png`: after `pnpm build`, run `node scripts/capture.mjs <playwright-core dir> assets`. `node scripts/capture.mjs <dir> preview <out>` writes full-page captures and a scroll video for review.
- Vercel: Root Directory `site`, framework Vite; `vercel.json` sets the install and build commands.
