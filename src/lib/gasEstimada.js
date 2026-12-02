// Gasolina ESTIMADA de un día: millas × precio por galón ÷ consumo del carro.
// La semana y el mes restan lo pagado; esto es solo para comparar días
// (docs/criterios-gasolina-dia-estimada.md). Todo sale de los llenados de Rey.

import { round2 } from "./earnings.js";
import { deliveryOnly } from "./platforms.js";

const HUECO_MAX = 600; // más millas entre dos llenados = falta uno sin apuntar
const TRAMO_MIN = 300;
const MILLAS_OBJETIVO = 2000;

const carroDe = (f) => f.vehiculo || "kia";
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);

function diasAntes(iso, n) {
  const [y, m, d] = iso.split("-").map(Number);
  const f = new Date(y, m - 1, d - n);
  return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, "0")}-${String(f.getDate()).padStart(2, "0")}`;
}

// Consumo real (mpg) de un carro con los llenados hasta `fecha`, o null.
export function consumoReal(fuelups, vehiculo, fecha = "9999-12-31") {
  const fs = (fuelups || [])
    .filter((f) => carroDe(f) === vehiculo && num(f.odometro) > 0 && num(f.galones) > 0 && String(f.fecha) <= fecha)
    .sort((a, b) => num(a.odometro) - num(b.odometro));
  const tramos = [];
  let actual = [];
  for (const f of fs) {
    const ult = actual.at(-1);
    if (ult && num(f.odometro) - num(ult.odometro) > HUECO_MAX) {
      tramos.push(actual);
      actual = [];
    }
    actual.push(f);
  }
  if (actual.length) tramos.push(actual);
  let millas = 0;
  let galones = 0;
  for (const t of tramos.reverse()) {
    const mi = num(t.at(-1).odometro) - num(t[0].odometro);
    if (mi < TRAMO_MIN) continue;
    millas += mi;
    galones += t.slice(1).reduce((s, f) => s + num(f.galones), 0);
    if (millas >= MILLAS_OBJETIVO) break;
  }
  return galones > 0 ? millas / galones : null;
}

// Precio por galón en `fecha`: llenados con galones de los 30 días hasta ese
// día; si no hay, los 5 últimos con galones. null si nunca se apuntaron galones.
export function precioGalon(fuelups, fecha) {
  const con = (fuelups || []).filter((f) => num(f.galones) > 0 && num(f.costo) > 0 && String(f.fecha) <= fecha);
  let usar = con.filter((f) => String(f.fecha) >= diasAntes(fecha, 30));
  if (!usar.length) usar = con.sort((a, b) => String(a.fecha).localeCompare(String(b.fecha))).slice(-5);
  const gal = usar.reduce((s, f) => s + num(f.galones), 0);
  return gal > 0 ? usar.reduce((s, f) => s + num(f.costo), 0) / gal : null;
}

// $ por milla de un carro en `fecha`. config: Ajustes (mpg de respaldo y
// precio de respaldo si nunca se apuntaron galones).
export function costoMilla(datos, vehiculo, fecha) {
  const cfg = datos.config || {};
  const mpg = consumoReal(datos.fuelups, vehiculo, fecha) || num(vehiculo === "tucson" ? cfg.tucson_mpg : cfg.mpg);
  const precio = precioGalon(datos.fuelups, fecha) || num(cfg.gas_price);
  return mpg > 0 && precio > 0 ? { porMilla: precio / mpg, mpg, precio } : { porMilla: 0, mpg: mpg || null, precio: precio || null };
}

// Gasolina estimada del día: total y detalle por carro.
export function gasolinaEstimadaDia(datos, fecha) {
  const porCarro = new Map();
  for (const r of deliveryOnly(datos.routes || [])) {
    if (r.fecha !== fecha || !(num(r.millas) > 0)) continue;
    const v = r.vehiculo || "kia";
    porCarro.set(v, (porCarro.get(v) || 0) + num(r.millas));
  }
  const carros = [...porCarro].map(([vehiculo, millas]) => {
    const c = costoMilla(datos, vehiculo, fecha);
    return { vehiculo, millas: round2(millas), porMilla: c.porMilla, mpg: c.mpg, precio: c.precio, costo: millas * c.porMilla };
  });
  return { total: round2(carros.reduce((s, c) => s + c.costo, 0)), carros: carros.map((c) => ({ ...c, costo: round2(c.costo) })) };
}
