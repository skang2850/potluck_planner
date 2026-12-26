import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { HashRouter } from "react-router";
import "@fontsource-variable/instrument-sans/index.css";
import "./index.css";
import App from "./App.tsx";
import { AuthProvider } from "./auth/AuthProvider";

// HashRouter (URLs like /potluck_planner/#/login) because the client is deployed to
// GitHub Pages, which can't serve index.html for deep links like /potluck_planner/login.
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <HashRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </HashRouter>
  </StrictMode>,
);
