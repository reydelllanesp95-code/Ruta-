// Forzar actualización de la PWA instalada: pide al service worker que busque
// la versión nueva, espera a que se instale y active (skipWaiting/clientsClaim
// en vite.config.js) y recarga. Sin esperar, la recarga traía la versión vieja.
const ESPERA_MS = 10000; // con mala señal, no dejar el botón colgado

export async function updateAndReload() {
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) {
      await reg.update();
      await esperarActivacion(reg.installing || reg.waiting, ESPERA_MS);
    }
  } catch {
    // Sin service worker (o sin red): recargar igual es lo mejor que podemos hacer.
  }
  window.location.reload();
}

function esperarActivacion(sw, ms) {
  if (!sw) return Promise.resolve();
  return new Promise((resolve) => {
    const t = setTimeout(resolve, ms);
    sw.addEventListener("statechange", () => {
      if (sw.state === "activated" || sw.state === "redundant") {
        clearTimeout(t);
        resolve();
      }
    });
  });
}

// Fecha del build actual, para comprobar a simple vista qué versión se ve.
/* global __BUILD_TIME__ */
export const BUILD_TIME = typeof __BUILD_TIME__ !== "undefined" ? __BUILD_TIME__ : "";
