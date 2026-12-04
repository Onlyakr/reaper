import { fileURLToPath } from "node:url";

import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, lazyPlugins } from "vite-plus";

const host = process.env.TAURI_DEV_HOST;

export default defineConfig({
  clearScreen: false,
  server: {
    port: 5173,
    strictPort: true,
    host: host ?? false,
    hmr: host ? { protocol: "ws", host, port: 5174 } : undefined,
    watch: { ignored: ["**/src-tauri/**"] },
  },
  envPrefix: ["VITE_", "TAURI_ENV_*"],
  build: {
    target: "safari16",
    minify: process.env.TAURI_ENV_DEBUG ? false : "oxc",
    sourcemap: Boolean(process.env.TAURI_ENV_DEBUG),
  },
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  plugins: lazyPlugins(() => [react(), tailwindcss()]),
  staged: {
    "*.{js,jsx,ts,tsx,mjs,cjs,json,jsonc,css,md,yml,yaml}": "vp check --fix",
    "*.rs": "rustfmt --edition 2024",
  },
  fmt: {
    ignorePatterns: [
      "src-tauri/target/**",
      "src-tauri/gen/**",
      "site/pnpm-lock.yaml",
      "site/public/demo/**",
    ],
  },
  lint: {
    plugins: ["react", "typescript", "oxc"],
    // site/ is its own package (Vercel builds it alone) and typechecks itself in `pnpm build`.
    ignorePatterns: ["src-tauri/target/**", "src-tauri/gen/**", "site/**"],
    rules: {
      "react/rules-of-hooks": "error",
      "react/only-export-components": ["warn", { allowConstantExport: true }],
      "vite-plus/prefer-vite-plus-imports": "error",
      "eslint/no-warning-comments": [
        "error",
        { terms: ["todo", "fixme", "xxx"], location: "anywhere" },
      ],
    },
    options: {
      typeAware: true,
      typeCheck: true,
    },
    jsPlugins: [{ name: "vite-plus", specifier: "vite-plus/oxlint-plugin" }],
  },
  test: {
    include: ["src/**/*.test.ts"],
  },
});
