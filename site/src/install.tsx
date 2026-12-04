import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import { Install } from "./pages/install";
import "./index.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Install />
  </StrictMode>,
);
