// Capa de almacenamiento sobre localStorage. [Aud 12][Aud 15][Aud 18]
//
// - Reemplaza window.storage (que solo existe dentro de claude.ai).
// - Cada blob se guarda como { schemaVersion, data } para permitir migraciones.
// - Si existe window.storage con datos viejos, se migran una sola vez.
// - Todo va en try/catch: si localStorage falla, no se rompe la app.

import { SCHEMA_VERSION, KEY_CONFIG, KEY_ROUTES, META_V1_KEYS } from "./constants.js";
import {
  recalcUpsRoute, retasarUpsRoute, UPS_RETENCION_PROVISIONAL, UPS_RETENCION_CHEQUE,
  recalcUpsSemanas, millaRealUpsRoute, UPS_MILLA_VIEJA, UPS_MILLA_REAL,
} from "./platforms.js";

function hasLocalStorage() {
  try {
    return typeof localStorage !== "undefined" && localStorage !== null;
  } catch {
    return false;
  }
}

// Migraciones encadenadas: MIGRACIONES[v](key, data) lleva de v a v+1.
const MIGRACIONES = {
  // 1 → 2: meta semanal v2. Los umbrales viejos de la config se borran (la
  // config los rellena con los nuevos por defecto).
  1: (key, data) => {
    if (key !== KEY_CONFIG || !data || typeof data !== "object") return data;
    const out = { ...data };
    for (const k of META_V1_KEYS) delete out[k];
    return out;
  },
  // 2 → 3: overtime de UPS. Los turnos UPS de más de 8 h se recalculan con
  // sus tarifas congeladas para pagar las horas extra a tiempo y medio.
  2: (key, data) => {
    if (key !== KEY_ROUTES || !Array.isArray(data)) return data;
    return data.map(recalcUpsRoute);
  },
  // 3 → 4: retención real de UPS (15.9 %, primer cheque). Los turnos y la
  // config que seguían con el 18 % provisional pasan a 15.9 %.
  3: (key, data) => {
    if (key === KEY_ROUTES && Array.isArray(data)) return data.map(retasarUpsRoute);
    if (key === KEY_CONFIG && data && typeof data === "object" && Number(data.ups_retencion_pct) === UPS_RETENCION_PROVISIONAL) {
      return { ...data, ups_retencion_pct: UPS_RETENCION_CHEQUE };
    }
    return data;
  },
  // 4 → 5: overtime semanal de UPS (40 h normales lunes–domingo) y milla real
  // $0.76. Los turnos UPS guardados se recalculan; la config con 0.70 pasa a 0.76.
  4: (key, data) => {
    if (key === KEY_ROUTES && Array.isArray(data)) return recalcUpsSemanas(data.map(millaRealUpsRoute));
    if (key === KEY_CONFIG && data && typeof data === "object" && Number(data.ups_tarifa_milla) === UPS_MILLA_VIEJA) {
      return { ...data, ups_tarifa_milla: UPS_MILLA_REAL };
    }
    return data;
  },
};

// Lleva un blob persistido a la versión de esquema actual. [Aud 12]
export function migrate(blob, key = "") {
  // Formato nuevo: { schemaVersion, data }
  if (blob && typeof blob === "object" && "schemaVersion" in blob && "data" in blob) {
    let { schemaVersion, data } = blob;
    while (schemaVersion < SCHEMA_VERSION) {
      if (MIGRACIONES[schemaVersion]) data = MIGRACIONES[schemaVersion](key, data);
      schemaVersion++;
    }
    return data;
  }
  // Formato viejo (window.storage guardaba el dato pelado): se acepta tal cual.
  return blob;
}

function wrap(data) {
  return JSON.stringify({ schemaVersion: SCHEMA_VERSION, data });
}

// Copia datos desde window.storage a localStorage una sola vez, si aplica.
// [Aud 15]
async function migrateFromWindowStorage(key) {
  try {
    if (
      typeof window === "undefined" ||
      !window.storage ||
      typeof window.storage.get !== "function"
    ) {
      return null;
    }
    const marker = key + "_migrated";
    if (hasLocalStorage() && localStorage.getItem(marker)) return null;
    const res = await window.storage.get(key, false);
    if (res && res.value) {
      const data = JSON.parse(res.value);
      if (hasLocalStorage()) {
        localStorage.setItem(key, wrap(data));
        localStorage.setItem(marker, "1");
      }
      return { value: JSON.stringify(data) };
    }
    if (hasLocalStorage()) localStorage.setItem(marker, "1");
  } catch {
    // Si la migración falla, seguimos sin datos: no es fatal.
  }
  return null;
}

// API de bajo nivel compatible con la que usaba window.storage:
// get(key) -> { value: <string JSON del dato> } | null
export async function get(key) {
  try {
    if (!hasLocalStorage()) return await migrateFromWindowStorage(key);
    const raw = localStorage.getItem(key);
    if (raw == null) return await migrateFromWindowStorage(key);
    const data = migrate(JSON.parse(raw), key);
    return { value: JSON.stringify(data) };
  } catch {
    return null;
  }
}

// set(key, value) donde value es un string JSON del dato. Lanza si falla, para
// que la UI muestre el estado de error y permita reintentar. [Aud 18]
export async function set(key, value) {
  if (!hasLocalStorage()) {
    throw new Error("El almacenamiento del navegador no está disponible");
  }
  const data = JSON.parse(value);
  localStorage.setItem(key, wrap(data));
  return true;
}

// Helpers de alto nivel para módulos que trabajan con objetos directamente.
export async function loadJSON(key, fallback = null) {
  const res = await get(key);
  if (!res) return fallback;
  try {
    return JSON.parse(res.value);
  } catch {
    return fallback;
  }
}

export async function saveJSON(key, data) {
  return set(key, JSON.stringify(data));
}
