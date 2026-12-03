import { defineConfig } from "vite-plus";

export default defineConfig({
  staged: {
    "*.{js,jsx,ts,tsx,mjs,cjs,json,jsonc,css,md,yml,yaml}": "vp check --fix",
    "*.rs": "rustfmt --edition 2024",
  },
  lint: {
    rules: {
      "eslint/no-warning-comments": [
        "error",
        { terms: ["todo", "fixme", "xxx"], location: "anywhere" },
      ],
    },
  },
});
