import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { AppProviders } from "@/providers/AppProviders";
import { AppRoutes } from "@/App";
import "@/styles/globals.css";

const root = document.getElementById("app");
if (!root) {
  throw new Error("Missing #app mount point");
}

createRoot(root).render(
  <StrictMode>
    <AppProviders>
      <AppRoutes />
    </AppProviders>
  </StrictMode>
);
