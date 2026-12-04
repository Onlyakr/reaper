// Builds the site's live demo (the real UI on demo data plus its scripted tour) into
// site/public/demo/. Run from the repo root: node scripts/screenshots/build-demo.mjs
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

import { appIcons } from "./app-icons.mjs";

const repo = fileURLToPath(new URL("../..", import.meta.url));
const icons = appIcons();
console.log(`icons: ${Object.keys(icons).join(", ") || "none"}`);

execFileSync("vp", ["build", "--config", "scripts/screenshots/demo.config.ts"], {
  cwd: repo,
  stdio: "inherit",
  env: {
    ...process.env,
    REAPER_DEMO_INIT: JSON.stringify({ icons, settings: { welcomeDone: true } }),
  },
});
console.log("built site/public/demo/");
