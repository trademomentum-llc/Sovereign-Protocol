import "@/lib/logger";
import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import { TRPCProvider } from "@/providers/trpc";
import "./style.css";

createRoot(document.getElementById("root")!).render(
  <TRPCProvider>
    <App />
  </TRPCProvider>,
);

if ("serviceWorker" in navigator && import.meta.env.PROD) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch((error) => {
      console.warn("App installation worker could not be registered", error);
    });
  });
}
