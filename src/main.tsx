import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { App } from "./App";
import { syncTextSize } from "./features/settings/text-size";
import { syncWindowMode } from "./features/settings/window-mode";
import "./index.css";

syncWindowMode();
syncTextSize();

const root = document.getElementById("root");
if (!root) throw new Error("Missing #root element");

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
