/// <reference types="vite/client" />
// The real app (as src/main.tsx starts it) on demo data, then the scripted tour the site plays.
import { createElement, StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { App } from "../../../src/App";
import { syncTextSize } from "../../../src/features/settings/text-size";
import { syncWindowMode } from "../../../src/features/settings/window-mode";

import "./demo.css";
import { startDriver } from "./driver";

syncWindowMode();
syncTextSize();
createRoot(document.getElementById("root")!).render(
  createElement(StrictMode, null, createElement(App)),
);
startDriver();
