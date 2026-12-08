import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { HashRouter } from "react-router-dom";
import App from "./App.tsx";
import "./index.css";
import { CaseStoreProvider } from "./store/CaseStore.tsx";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <HashRouter>
      <CaseStoreProvider>
        <App />
      </CaseStoreProvider>
    </HashRouter>
  </StrictMode>,
);
