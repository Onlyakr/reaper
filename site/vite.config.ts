import { fileURLToPath } from "node:url";

import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const page = (path: string) => fileURLToPath(new URL(path, import.meta.url));

// Two static pages: the home page and /install (install/index.html), so any static host serves both.
export default defineConfig({
  appType: "mpa",
  plugins: [react(), tailwindcss()],
  build: {
    target: "es2022",
    rolldownOptions: {
      input: { home: page("index.html"), install: page("install/index.html") },
    },
  },
});
