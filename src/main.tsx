import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import "./index.css";
// Enregistre `beforeinstallprompt` dès le démarrage : l'événement n'est émis
// qu'une fois, avant que l'écran Réglages ne soit forcément monté.
import "./lib/pwa";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

/**
 * L'écran d'ouverture est peint par index.html avant le JavaScript. On le
 * laisse respirer le temps d'une courte animation, puis on le retire une fois
 * la première page réellement peinte (double rAF) : aucun flash blanc.
 */
const splashStartedAt = performance.now();

function dismissSplash() {
  const splash = document.getElementById("app-splash");
  if (!splash) return;
  splash.dataset.leaving = "true";
  window.setTimeout(() => splash.remove(), 520);
}

requestAnimationFrame(() => {
  requestAnimationFrame(() => {
    const delay = Math.max(0, 780 - (performance.now() - splashStartedAt));
    window.setTimeout(dismissSplash, delay);
  });
});

// La moindre interaction retire l'écran d'ouverture : l'application répond
// immédiatement, sans attendre la fin de l'animation.
window.addEventListener("pointerdown", dismissSplash, { once: true, passive: true });
window.addEventListener("keydown", dismissSplash, { once: true });

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    const hadController = Boolean(navigator.serviceWorker.controller);
    let reloadedAfterUpdate = false;

    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (!hadController || reloadedAfterUpdate) return;
      reloadedAfterUpdate = true;
      window.location.reload();
    });

    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {
      // L'installation reste utilisable même si le navigateur bloque le SW.
    });
  });
}
