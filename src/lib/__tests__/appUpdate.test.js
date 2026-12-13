import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { updateAndReload } from "../appUpdate.js";

// Service worker falso: update() deja uno "installing" que se activa cuando
// el test lo dice. Registra en qué orden pasan las cosas.
function montar({ activaEnMs = null } = {}) {
  const pasos = [];
  const sw = {
    state: "installing",
    oyentes: [],
    addEventListener(ev, fn) { if (ev === "statechange") this.oyentes.push(fn); },
    cambiar(estado) { this.state = estado; pasos.push(estado); this.oyentes.forEach((f) => f()); },
  };
  const reg = {
    installing: null,
    waiting: null,
    async update() {
      pasos.push("update");
      reg.installing = sw;
      if (activaEnMs != null) setTimeout(() => sw.cambiar("activated"), activaEnMs);
    },
  };
  vi.stubGlobal("navigator", { serviceWorker: { getRegistration: async () => reg } });
  vi.stubGlobal("window", { location: { reload: () => pasos.push("reload") } });
  return pasos;
}

describe("botón Actualizar (criterios-pwa-actualizar.md)", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it("espera a que el service worker nuevo se active antes de recargar", async () => {
    const pasos = montar({ activaEnMs: 3000 });
    const p = updateAndReload();
    await vi.advanceTimersByTimeAsync(2999);
    expect(pasos).toEqual(["update"]);
    await vi.advanceTimersByTimeAsync(1);
    await p;
    expect(pasos).toEqual(["update", "activated", "reload"]);
  });

  it("si no hay versión nueva recarga enseguida", async () => {
    const pasos = [];
    vi.stubGlobal("navigator", { serviceWorker: { getRegistration: async () => ({ installing: null, waiting: null, update: async () => pasos.push("update") }) } });
    vi.stubGlobal("window", { location: { reload: () => pasos.push("reload") } });
    await updateAndReload();
    expect(pasos).toEqual(["update", "reload"]);
  });

  it("con mala señal no se queda colgado: recarga a los 10 s", async () => {
    const pasos = montar({ activaEnMs: null });
    const p = updateAndReload();
    await vi.advanceTimersByTimeAsync(10000);
    await p;
    expect(pasos).toEqual(["update", "reload"]);
  });

  it("sin service worker recarga igual", async () => {
    const pasos = [];
    vi.stubGlobal("navigator", {});
    vi.stubGlobal("window", { location: { reload: () => pasos.push("reload") } });
    await updateAndReload();
    expect(pasos).toEqual(["reload"]);
  });
});
