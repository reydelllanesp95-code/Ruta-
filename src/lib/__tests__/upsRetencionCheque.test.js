import { describe, it, expect } from "vitest";
import { validateShift, makeShift, retasarUpsRoute } from "../platforms.js";
import { migrate } from "../storage.js";
import { KEY_ROUTES, KEY_CONFIG, DEFAULT_CONFIG } from "../constants.js";
import { sanitizeConfig } from "../config.js";

const T18 = { hora: 23, milla: 0.7, retencionPct: 18 };

function guardar(input) {
  expect(validateShift(input).ok).toBe(true);
  return makeShift(input);
}
const corto = () => guardar({ plataforma: "ups", fecha: "2026-11-25", horaInicio: "13:00", horaFin: "18:15", millas: "35", upsTarifas: T18 });
const largo = () => guardar({ plataforma: "ups", fecha: "2026-12-03", horaInicio: "10:20", horaFin: "20:26", millas: "84", upsTarifas: T18 });

describe("UPS retención del cheque 15.9 % (criterios-ups-retencion-cheque.md)", () => {
  it("1. turno del 25-nov → te queda $126.05", () => {
    const r = retasarUpsRoute(corto());
    expect(r.ups.retencionPct).toBe(15.9);
    expect(r.ups.brutoHoras).toBe(120.75);
    expect(r.ups.retenido).toBe(19.2);
    expect(r.ups.reembolso).toBe(24.5);
    expect(r.ups.neto).toBe(126.05);
    expect(r.ganancia).toBe(126.05);
    expect(r.pagoBase).toBe(126.05);
  });

  it("2. turno con overtime del 3-dic → te queda $274.47", () => {
    const r = retasarUpsRoute(largo());
    expect(r.ups.brutoHoras).toBe(256.45);
    expect(r.ups.retenido).toBe(40.78);
    expect(r.ups.reembolso).toBe(58.8);
    expect(r.ups.neto).toBe(274.47);
    expect(r.ups.horasExtra).toBe(2.1);
  });

  it("3. turno UPS con otro % y turnos de otras plataformas no cambian", () => {
    const otro = guardar({ plataforma: "ups", fecha: "2026-12-04", horaInicio: "09:00", horaFin: "15:00", millas: "40", upsTarifas: { ...T18, retencionPct: 12 } });
    expect(retasarUpsRoute(otro)).toBe(otro);
    const flex = { id: "x", plataforma: "flex", ganancia: 90 };
    expect(retasarUpsRoute(flex)).toBe(flex);
  });

  it("4. config: 18 → 15.9, otro valor se respeta, por defecto 15.9", () => {
    expect(migrate({ schemaVersion: 3, data: { ups_retencion_pct: 18, ups_tarifa_hora: 23 } }, KEY_CONFIG)).toEqual({ ups_retencion_pct: 15.9, ups_tarifa_hora: 23 });
    expect(migrate({ schemaVersion: 3, data: { ups_retencion_pct: 20 } }, KEY_CONFIG)).toEqual({ ups_retencion_pct: 20 });
    expect(DEFAULT_CONFIG.ups_retencion_pct).toBe(15.9);
    expect(sanitizeConfig({}).ups_retencion_pct).toBe(15.9);
  });

  it("5. la migración 3 → 4 pasa los turnos guardados y no se repite en v4", () => {
    const rutas = [corto(), largo()];
    expect(rutas.map((r) => retasarUpsRoute(r).ups.neto)).toEqual([126.05, 274.47]);
    // La cadena sigue hasta v5 (milla 0.70 → 0.76, criterios-ups-overtime-semanal.md).
    const out = migrate({ schemaVersion: 3, data: rutas }, KEY_ROUTES);
    expect(out.map((r) => r.ups.neto)).toEqual([128.15, 279.51]);
    const yaV5 = migrate({ schemaVersion: 5, data: rutas }, KEY_ROUTES);
    expect(yaV5).toBe(rutas);
  });
});
