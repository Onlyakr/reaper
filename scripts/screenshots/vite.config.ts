import { fileURLToPath } from "node:url";

import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite-plus";

const repo = fileURLToPath(new URL("../..", import.meta.url));
const mock = fileURLToPath(new URL("./tauri-mock.ts", import.meta.url));

// The real UI from src/, with the Tauri API swapped for the demo-data mock.
export default defineConfig({
  root: repo,
  clearScreen: false,
  server: { port: 5397, strictPort: true, watch: { ignored: ["**/src-tauri/**", "**/site/**"] } },
  resolve: {
    alias: [
      { find: /^@tauri-apps\/api\/(core|event|window)$/, replacement: mock },
      { find: "@", replacement: fileURLToPath(new URL("../../src", import.meta.url)) },
    ],
  },
  plugins: [react(), tailwindcss()],
});
