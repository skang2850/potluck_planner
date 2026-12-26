import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { DietaryPreview } from "./DietaryPreview";
import "./preview.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <DietaryPreview />
  </StrictMode>,
);
