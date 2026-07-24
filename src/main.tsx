import React from "react";
import ReactDOM from "react-dom/client";
import { registerSW } from "virtual:pwa-register";
import App from "./App";
import { isChunkError, recoverFromChunkError } from "./chunkReload";
import "./index.css";
import "./print.css";

registerSW({ immediate: true });

// Recover automatically from stale HTML/chunk mismatches after deploy.
window.addEventListener("vite:preloadError", () => {
  recoverFromChunkError();
});

window.addEventListener("unhandledrejection", (event) => {
  if (isChunkError((event as PromiseRejectionEvent).reason)) recoverFromChunkError();
});

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
