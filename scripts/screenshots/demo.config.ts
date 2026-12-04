import { fileURLToPath } from "node:url";

import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite-plus";

const mock = fileURLToPath(new URL("./tauri-mock.ts", import.meta.url));
// build-demo.mjs passes the App icons and the settings the mock starts from.
const init = process.env.REAPER_DEMO_INIT ?? "{}";

// The site's live demo: the real UI from src/ on demo data, with the scripted tour (demo/driver.ts),
// built as static files into site/public/demo/. Relative URLs, so it works under /demo/.
export default defineConfig({
  root: fileURLToPath(new URL("./demo", import.meta.url)),
  base: "./",
  clearScreen: false,
  logLevel: "warn",
  build: {
    outDir: fileURLToPath(new URL("../../site/public/demo", import.meta.url)),
    emptyOutDir: true,
    target: "safari16",
    reportCompressedSize: false,
    chunkSizeWarningLimit: 1500,
  },
  resolve: {
    alias: [
      { find: /^@tauri-apps\/api\/(core|event|window)$/, replacement: mock },
      { find: "@", replacement: fileURLToPath(new URL("../../src", import.meta.url)) },
    ],
  },
  plugins: [
    react(),
    tailwindcss(),
    {
      name: "reaper-demo-init",
      transformIndexHtml: () => [
        { tag: "script", children: `window.__captureInit = ${init};`, injectTo: "head-prepend" },
      ],
    },
  ],
});
