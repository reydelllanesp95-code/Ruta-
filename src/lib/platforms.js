// Plataformas de trabajo y turnos manuales (Amazon Flex, Spark Driver, …).
//
// Los turnos se guardan en la MISMA colección que las rutas (KEY_ROUTES) con
// campos opcionales extra, así no hace falta migrar datos: una ruta vieja sin
// `plataforma` se considera OnTrac (todas las rutas CSV vinieron de OnTrac).

import { summarizeBlocks } from "./guidedShift.js";
import { SCHEMA_VERSION } from "./constants.js";
import { makeUUID, round2, validateNonNegative, parseDatePart, payWeekStart } from "./earnings.js";
import { VEHICLES, DEFAULT_VEHICLE } from "./vehicles.js";

export const PLATFORMS = {
  flex: { label: "Amazon Flex", archived: false },
  spark: { label: "Spark Driver", archived: false },
  lyft: { label: "Lyft", archived: false },
  uber: { label: "Uber", archived: false },
  // Empleo por hora + por milla; UPS retiene impuestos (solo sobre las horas).
  ups: { label: "UPS", archived: false },
  otro: { label: "Otro", archived: false },
  ontrac: { label: "OnTrac", archived: true },
  // Viajes a limpiar (EverOP). No es reparto: va aparte de las ganancias.
  limpieza: { label: "Limpieza", archived: false, cleaning: true },
};

// Plataformas de REPARTO activas (sin las archivadas ni limpieza).
export const ACTIVE_PLATFORMS = Object.keys(PLATFORMS).filter(
  (k) => !PLATFORMS[k].archived && !PLATFORMS[k].cleaning
);
// Lo que se puede elegir al apuntar un turno: reparto + limpieza.
export const SHIFT_PLATFORMS = [...ACTIVE_PLATFORMS, "limpieza"];

export function isCleaning(route) {
  return Boolean(route && route.plataforma === "limpieza");
}

export function isUps(route) {
  return Boolean(route && route.plataforma === "ups");
}

// Overtime de UPS: lo que pase de 8 h en el turno se paga a tiempo y medio.
export const UPS_HORAS_NORMALES = 8;
export const UPS_FACTOR_EXTRA = 1.5;

// Overtime semanal: cuando las horas normales de la semana (lunes–domingo)
// llegan a 40, todo lo que sigue esa semana es overtime. El overtime diario
// no cuenta para esas 40 (talón de UPS del 12-dic-2026).
export const UPS_HORAS_SEMANA = 40;

// Pago de un turno UPS: las horas (normales + overtime) pagan impuestos; las
// millas son reembolso. tarifas: { hora, milla, retencionPct }. Montos redondeados.
// maxNormales: horas normales que le quedan disponibles al turno (8 por día, o
// menos si la semana ya va cerca de 40); el resto es overtime.
export function upsPay(horas, millas, tarifas, maxNormales = UPS_HORAS_NORMALES) {
  const horasNormales = round2(Math.min(horas, Math.max(0, maxNormales)));
  const horasExtra = round2(horas - horasNormales);
  const brutoNormal = round2(horasNormales * tarifas.hora);
  const brutoExtra = round2(horasExtra * tarifas.hora * UPS_FACTOR_EXTRA);
  const brutoHoras = round2(brutoNormal + brutoExtra);
  const retenido = round2((brutoHoras * tarifas.retencionPct) / 100);
  const reembolso = round2(millas * tarifas.milla);
  return {
    horasNormales, horasExtra, brutoNormal, brutoExtra,
    brutoHoras, retenido, reembolso, neto: round2(brutoHoras - retenido + reembolso),
  };
}

// Recalcula el pago de un turno UPS guardado con sus tarifas congeladas.
// Lo usa la migración que mete el overtime en turnos viejos de más de 8 h.
export function recalcUpsRoute(route) {
  if (!route || !route.ups || !(Number(route.ups.horasPagadas) > UPS_HORAS_NORMALES)) return route;
  const u = route.ups;
  const tarifas = { hora: Number(u.hora), milla: Number(u.milla), retencionPct: Number(u.retencionPct) };
  const ups = { ...u, ...upsPay(Number(u.horasPagadas), Number(u.millasPagadas) || 0, tarifas) };
  return { ...route, ups, pagoBase: ups.neto, ganancia: ups.neto };
}

// Recalcula el pago de todos los turnos UPS aplicando el overtime diario y el
// semanal, en orden de fecha y hora de entrada dentro de cada semana lunes–domingo.
// Cada turno usa sus tarifas congeladas. Los demás turnos y el orden no cambian.
export function recalcUpsSemanas(routes) {
  const list = routes || [];
  const ups = list
    .filter((r) => r && r.ups && Number(r.ups.horasPagadas) > 0)
    .sort((a, b) => String(a.fecha).localeCompare(String(b.fecha)) || String(a.horaInicio || "").localeCompare(String(b.horaInicio || "")));
  const normalesSemana = {};
  const normalesDia = {};
  const nuevos = new Map();
  for (const r of ups) {
    const u = r.ups;
    const horas = Number(u.horasPagadas);
    const fecha = parseDatePart(r.fecha);
    const semana = fecha ? payWeekStart(fecha, 1) : null;
    const usadasDia = fecha ? normalesDia[fecha] || 0 : 0;
    const usadasSemana = semana ? normalesSemana[semana] || 0 : 0;
    const max = Math.min(UPS_HORAS_NORMALES - usadasDia, UPS_HORAS_SEMANA - usadasSemana);
    const tarifas = { hora: Number(u.hora), milla: Number(u.milla), retencionPct: Number(u.retencionPct) };
    const pago = upsPay(horas, Number(u.millasPagadas) || 0, tarifas, max);
    if (fecha) {
      normalesDia[fecha] = round2(usadasDia + pago.horasNormales);
      normalesSemana[semana] = round2(usadasSemana + pago.horasNormales);
    }
    const nuevo = { ...u, ...pago };
    nuevos.set(r, { ...r, ups: nuevo, pagoBase: nuevo.neto, ganancia: nuevo.neto });
  }
  return list.map((r) => nuevos.get(r) || r);
}

// Pago de un turno UPS que aún no está guardado (vista previa del formulario),
// con el overtime semanal de los demás turnos UPS de su semana. Al editar, se
// pasa su id para no contarlo dos veces. turno: { id?, fecha, horaInicio,
// horas, millas, tarifas }. Devuelve lo mismo que upsPay.
export function upsPagoEnSemana(routes, turno) {
  const { id, fecha, horaInicio, horas, millas, tarifas } = turno;
  const prov = { id: "__vista_previa__", plataforma: "ups", fecha, horaInicio, ups: { ...tarifas, horasPagadas: horas, millasPagadas: millas } };
  const otros = (routes || []).filter((r) => !id || r.id !== id);
  const { ups } = recalcUpsSemanas([...otros, prov]).at(-1);
  const { hora, milla, retencionPct, horasPagadas, millasPagadas, ...pago } = ups;
  return pago;
}

// Tarifa por milla real de UPS (talón del 12-dic-2026); la de antes era 0.70.
export const UPS_MILLA_VIEJA = 0.7;
export const UPS_MILLA_REAL = 0.76;

// Turno UPS guardado con la milla vieja → milla real (sin recalcular; eso lo
// hace recalcUpsSemanas). Otro valor puesto a mano se respeta.
export function millaRealUpsRoute(route) {
  if (!route || !route.ups || Number(route.ups.milla) !== UPS_MILLA_VIEJA) return route;
  return { ...route, ups: { ...route.ups, milla: UPS_MILLA_REAL } };
}

// Retención provisional de UPS (antes del primer cheque) y la real del cheque
// del 11-dic-2026 (bruto horas $1,108.14, impuestos $175.83).
export const UPS_RETENCION_PROVISIONAL = 18;
export const UPS_RETENCION_CHEQUE = 15.9;

// Pasa un turno UPS guardado con la retención provisional a la del cheque y
// recalcula su pago con sus tarifas congeladas. Los demás turnos no cambian.
export function retasarUpsRoute(route) {
  if (!route || !route.ups || Number(route.ups.retencionPct) !== UPS_RETENCION_PROVISIONAL) return route;
  const u = route.ups;
  const tarifas = { hora: Number(u.hora), milla: Number(u.milla), retencionPct: UPS_RETENCION_CHEQUE };
  const ups = { ...u, retencionPct: UPS_RETENCION_CHEQUE, ...upsPay(Number(u.horasPagadas), Number(u.millasPagadas) || 0, tarifas) };
  return { ...route, ups, pagoBase: ups.neto, ganancia: ups.neto };
}

function upsTarifasValidas(t) {
  const ok = (n) => Number.isFinite(Number(n)) && Number(n) >= 0;
  return t && ok(t.hora) && ok(t.milla) && ok(t.retencionPct) && Number(t.retencionPct) <= 100;
}

export function platformOf(route) {
  const p = route && route.plataforma;
  return p && PLATFORMS[p] ? p : "ontrac";
}

export function platformLabel(id) {
  return (PLATFORMS[id] && PLATFORMS[id].label) || id;
}

// "HH:MM" → minutos desde medianoche, o null si no es válida.
function toMinutes(hhmm) {
  const m = String(hhmm || "").match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const h = Number(m[1]);
  const mi = Number(m[2]);
  if (h > 23 || mi > 59) return null;
  return h * 60 + mi;
}

// Horas entre inicio y fin. Si fin < inicio, el turno cruzó la medianoche.
// Falta alguna hora o son iguales → null (desconocido, NO 0).
export function hoursBetween(inicio, fin) {
  const a = toMinutes(inicio);
  const b = toMinutes(fin);
  if (a == null || b == null || a === b) return null;
  const diff = b > a ? b - a : b + 24 * 60 - a;
  return round2(diff / 60);
}

// Valida la entrada del formulario de turno. Devuelve { ok, error, values }.
export function validateShift(input) {
  let i = input || {};
  let summary = null;
  if (i.bloques != null && i.plataforma !== "limpieza" && i.plataforma !== "ups") {
    summary = summarizeBlocks(i.bloques, i.salidaCasa, i.llegadaCasa);
    if (!summary.ok) return summary;
    i = { ...i, pago: summary.pago, propina: summary.propina, horaInicio: summary.horaInicio, horaFin: summary.horaFin };
  }
  if (!SHIFT_PLATFORMS.includes(i.plataforma)) {
    return { ok: false, error: "Elige una plataforma." };
  }
  const limpieza = i.plataforma === "limpieza";
  const ups = i.plataforma === "ups";
  if (ups) {
    if (!i.horaInicio || !i.horaFin) return { ok: false, error: "Pon la hora de entrada y de salida de UPS." };
    if (!upsTarifasValidas(i.upsTarifas)) return { ok: false, error: "Revisa las tarifas de UPS en Más." };
    i = { ...i, pago: "0", propina: "" };
  }
  // UPS: solo entrada, salida y millas tecleadas (sin casa ni odómetro).
  if (i.plataforma === "ups") i = { ...i, salidaCasa: "", llegadaCasa: "", odoInicio: "", odoFin: "" };
  const fecha = parseDatePart(i.fecha);
  if (!fecha) return { ok: false, error: "La fecha no es válida." };
  // En limpieza no hay pago por viaje (Corvus paga al mes): pago vacío = 0.
  if (!limpieza && (i.pago === "" || i.pago == null)) return { ok: false, error: "Escribe el pago." };
  const pago = validateNonNegative(i.pago, "El pago");
  if (!pago.ok) return { ok: false, error: pago.error };
  const propina = validateNonNegative(i.propina, "La propina");
  if (!propina.ok) return { ok: false, error: propina.error };
  const vehiculo = i.vehiculo || DEFAULT_VEHICLE;
  if (!VEHICLES[vehiculo]) return { ok: false, error: "Elige un vehículo." };
  // Odómetro opcional: si vienen inicio y fin, las millas salen de ahí.
  const hayOdoIni = i.odoInicio !== "" && i.odoInicio != null;
  const hayOdoFin = i.odoFin !== "" && i.odoFin != null;
  if (hayOdoIni !== hayOdoFin) {
    return { ok: false, error: "Pon el odómetro de inicio y el de fin, o ninguno." };
  }
  let odoInicio = null;
  let odoFin = null;
  let millasInput = i.millas;
  if (hayOdoIni) {
    const a = validateNonNegative(i.odoInicio, "El odómetro de inicio");
    const b = validateNonNegative(i.odoFin, "El odómetro de fin");
    if (!a.ok) return { ok: false, error: a.error };
    if (!b.ok) return { ok: false, error: b.error };
    if (!(b.value > a.value)) {
      return { ok: false, error: "El odómetro de fin debe ser mayor que el de inicio." };
    }
    odoInicio = a.value;
    odoFin = b.value;
    millasInput = round2(b.value - a.value);
  }
  const millas = validateNonNegative(millasInput, "Las millas");
  if (!millas.ok) return { ok: false, error: millas.error };
  const hayInicio = Boolean(i.horaInicio);
  const hayFin = Boolean(i.horaFin);
  if (hayInicio !== hayFin) {
    return { ok: false, error: "Pon la hora de inicio y la de fin, o ninguna." };
  }
  if (hayInicio && hoursBetween(i.horaInicio, i.horaFin) == null) {
    return { ok: false, error: "Las horas no son válidas." };
  }
  // Salida y llegada a casa (opcionales): horas reales puerta a puerta.
  const haySalida = Boolean(i.salidaCasa);
  const hayLlegada = Boolean(i.llegadaCasa);
  if (haySalida !== hayLlegada) {
    return { ok: false, error: "Pon la hora de salida de casa y la de llegada, o ninguna." };
  }
  if (haySalida) {
    const reales = hoursBetween(i.salidaCasa, i.llegadaCasa);
    if (reales == null) return { ok: false, error: "Las horas de salida y llegada no son válidas." };
    const bloque = hayInicio ? hoursBetween(i.horaInicio, i.horaFin) : null;
    if (bloque != null && reales < bloque) {
      return {
        ok: false,
        error: "La salida y llegada a casa no cuadran: dan menos horas que el bloque.",
      };
    }
  }
  return {
    ok: true,
    values: {
      ...(summary ? { bloques: summary.bloques, horasBloques: summary.horas } : {}),
      plataforma: i.plataforma,
      fecha,
      pago: pago.value,
      propina: propina.value,
      millas: millas.value,
      vehiculo,
      odoInicio,
      odoFin,
      horaInicio: hayInicio ? i.horaInicio : "",
      horaFin: hayFin ? i.horaFin : "",
      salidaCasa: haySalida ? i.salidaCasa : "",
      llegadaCasa: hayLlegada ? i.llegadaCasa : "",
      local: limpieza ? String(i.local || "").trim() : "",
      ...(ups ? { ups: upsDetalle(i.horaInicio, i.horaFin, millas.value, i.upsTarifas) } : {}),
    },
  };
}

function upsDetalle(inicio, fin, millas, t) {
  const tarifas = { hora: Number(t.hora), milla: Number(t.milla), retencionPct: Number(t.retencionPct) };
  const horasPagadas = hoursBetween(inicio, fin);
  return { ...tarifas, horasPagadas, millasPagadas: millas, ...upsPay(horasPagadas, millas, tarifas) };
}

// Campos derivados de un turno válido (se usa al crear y al editar).
function shiftFields(v, nota) {
  return {
    plataforma: v.plataforma,
    origen: v.plataforma,
    fecha: v.fecha,
    horaInicio: v.horaInicio,
    horaFin: v.horaFin,
    ...(v.bloques ? { bloques: v.bloques } : {}),
    horas: v.horasBloques ?? hoursBetween(v.horaInicio, v.horaFin),
    salidaCasa: v.salidaCasa,
    llegadaCasa: v.llegadaCasa,
    local: v.local,
    // Horas reales (puerta a puerta) si hay salida/llegada; si no, null.
    horasReales: hoursBetween(v.salidaCasa, v.llegadaCasa),
    millas: v.millas,
    vehiculo: v.vehiculo,
    odoInicio: v.odoInicio,
    odoFin: v.odoFin,
    ...(v.ups ? { ups: v.ups } : {}),
    pagoBase: v.ups ? v.ups.neto : round2(v.pago),
    propina: v.ups ? 0 : round2(v.propina),
    ganancia: v.ups ? v.ups.neto : round2(v.pago + v.propina),
    nota: String(nota || "").trim(),
  };
}

// Crea un turno persistible. Lanza si la entrada no es válida.
export function makeShift(input) {
  const chk = validateShift(input);
  if (!chk.ok) throw new Error(chk.error);
  const id = makeUUID();
  return {
    id,
    schemaVersion: SCHEMA_VERSION,
    tipo: "turno",
    ...shiftFields(chk.values, input.nota),
    paquetes: 0,
    paradas: 0,
    huella: "turno-" + id, // único: nunca choca con la detección de duplicados del CSV
    detalle: [],
    filasCrudas: [],
    importadoEn: new Date().toISOString(),
  };
}

// Campos a actualizar al editar un turno existente.
export function shiftUpdate(input) {
  const chk = validateShift(input);
  if (!chk.ok) throw new Error(chk.error);
  return shiftFields(chk.values, input.nota);
}

export function isShift(route) {
  return Boolean(route && route.tipo === "turno");
}

// ---- Importar turnos desde CSV (plantilla) ----
// Columnas: plataforma,fecha,inicio,fin,pago,propina,millas,vehiculo,nota
// Pensado para el flujo foto del resumen → Claude → CSV → RUTA.

const PLATFORM_ALIASES = {
  flex: "flex", "amazon flex": "flex", amazon: "flex",
  spark: "spark", "spark driver": "spark", walmart: "spark",
  lyft: "lyft",
  uber: "uber",
  otro: "otro", other: "otro",
  limpieza: "limpieza", cleaning: "limpieza",
};
const VEHICLE_ALIASES = { kia: "kia", sorento: "kia", "kia sorento": "kia", tucson: "tucson", hyundai: "tucson", "hyundai tucson": "tucson" };

export const SHIFT_CSV_HEADER = "plataforma,fecha,salida,inicio,fin,llegada,pago,propina,millas,vehiculo,nota";

export function isShiftsCSVHeader(normHeader) {
  return normHeader.includes("plataforma") && normHeader.includes("pago");
}

// Clave para no importar dos veces el mismo turno.
function shiftDupKey(s) {
  return [s.plataforma, s.fecha, s.horaInicio || "", round2(s.ganancia)].join("|");
}

// rows: filas ya parseadas (la 0 es el encabezado). Devuelve
// { shifts, omitidas: [{ fila, motivo }], duplicados }.
export function parseShiftRows(rows, existentes = []) {
  const header = rows[0].map((h) => String(h).trim().toLowerCase());
  const idx = (name) => header.indexOf(name);
  const get = (row, name) => {
    const i = idx(name);
    return i < 0 || i >= row.length ? "" : String(row[i] == null ? "" : row[i]).trim();
  };
  const vistas = new Set((existentes || []).filter(isShift).map(shiftDupKey));
  const shifts = [];
  const omitidas = [];
  let duplicados = 0;
  for (let i = 1; i < rows.length; i++) {
    const row = rows[i];
    const fila = i + 1;
    const platRaw = get(row, "plataforma").toLowerCase();
    const vehRaw = get(row, "vehiculo").toLowerCase();
    const input = {
      plataforma: PLATFORM_ALIASES[platRaw] || platRaw,
      fecha: get(row, "fecha"),
      horaInicio: get(row, "inicio"),
      horaFin: get(row, "fin"),
      salidaCasa: get(row, "salida"),
      llegadaCasa: get(row, "llegada"),
      local: get(row, "local"),
      pago: get(row, "pago").replace(/[$,]/g, ""),
      propina: get(row, "propina").replace(/[$,]/g, ""),
      millas: get(row, "millas"),
      vehiculo: vehRaw ? VEHICLE_ALIASES[vehRaw] || vehRaw : DEFAULT_VEHICLE,
      nota: get(row, "nota"),
    };
    const chk = validateShift(input);
    if (!chk.ok) {
      omitidas.push({ fila, motivo: chk.error });
      continue;
    }
    const s = makeShift(input);
    const k = shiftDupKey(s);
    if (vistas.has(k)) {
      duplicados += 1;
      continue;
    }
    vistas.add(k);
    shifts.push(s);
  }
  return { shifts, omitidas, duplicados };
}

// Solo reparto (sin limpiezas): lo que cuentan las ganancias y el neto/hora.
export function deliveryOnly(routes) {
  return (routes || []).filter((r) => !isCleaning(r));
}
