import { describe, it, expect } from "vitest";
import { validateShift, makeShift, upsPay, recalcUpsRoute } from "../platforms.js";
import { migrate } from "../storage.js";
import { KEY_ROUTES, KEY_CONFIG } from "../constants.js";

const TARIFAS = { hora: 23, milla: 0.7, retencionPct: 18 };
const base = { plataforma: "ups", fecha: "2026-12-03", millas: "84", upsTarifas: TARIFAS };

function guardar(input) {
  expect(validateShift(input).ok).toBe(true);
  return makeShift(input);
}

describe("UPS overtime después de 8 h (criterios-ups-overtime.md)", () => {
  it("1. caso del 3-dic: 10.1 h y 84 mi → te queda $269.09", () => {
    const r = guardar({ ...base, horaInicio: "10:20", horaFin: "20:26" });
    expect(r.ups.horasPagadas).toBe(10.1);
    expect(r.ups.horasNormales).toBe(8);
    expect(r.ups.horasExtra).toBe(2.1);
    expect(r.ups.brutoNormal).toBe(184);
    expect(r.ups.brutoExtra).toBe(72.45);
    expect(r.ups.brutoHoras).toBe(256.45);
    expect(r.ups.retenido).toBe(46.16);
    expect(r.ups.reembolso).toBe(58.8);
    expect(r.ups.neto).toBe(269.09);
    expect(r.ganancia).toBe(269.09);
  });

  it("2. turno corto del 25-nov sigue dando $123.51 sin overtime", () => {
    const p = upsPay(5.25, 35, TARIFAS);
    expect(p.neto).toBe(123.51);
    expect(p.horasExtra).toBe(0);
  });

  it("3. exactamente 8 h → 0 h extra", () => {
    const p = upsPay(8, 0, TARIFAS);
    expect(p.horasExtra).toBe(0);
    expect(p.brutoHoras).toBe(184);
  });

  it("5. migración: recalcula turnos UPS viejos de más de 8 h y deja el resto igual", () => {
    const viejoLargo = {
      id: "a", plataforma: "ups", horas: 10.1, pagoBase: 249.29, ganancia: 249.29,
      ups: { hora: 23, milla: 0.7, retencionPct: 18, horasPagadas: 10.1, millasPagadas: 84,
        brutoHoras: 232.3, retenido: 41.81, reembolso: 58.8, neto: 249.29 },
    };
    const viejoCorto = {
      id: "b", plataforma: "ups", horas: 5.25, pagoBase: 123.51, ganancia: 123.51,
      ups: { hora: 23, milla: 0.7, retencionPct: 18, horasPagadas: 5.25, millasPagadas: 35,
        brutoHoras: 120.75, retenido: 21.74, reembolso: 24.5, neto: 123.51 },
    };
    const flex = { id: "c", plataforma: "flex", horas: 11, pagoBase: 150, ganancia: 180 };
    // Desde v2 la cadena sigue hasta v4: overtime (2→3) y luego retención del
    // cheque 15.9 % (3→4, criterios-ups-retencion-cheque.md). Con 18 % el
    // turno largo daba $269.09 tras 2→3.
    expect(recalcUpsRoute(viejoLargo).ups.neto).toBe(269.09);
    expect(recalcUpsRoute(viejoCorto)).toBe(viejoCorto);
    // …y luego 4→5 (criterios-ups-overtime-semanal.md): milla 0.70 → 0.76.
    // Con 15.9 % el turno largo daba $274.47 y el corto $126.05 tras 3→4.
    const out = migrate({ schemaVersion: 2, data: [viejoLargo, viejoCorto, flex] }, KEY_ROUTES);
    expect(out[0].ups.neto).toBe(279.51);
    expect(out[0].ganancia).toBe(279.51);
    expect(out[0].pagoBase).toBe(279.51);
    expect(out[1].ups.neto).toBe(128.15);
    expect(out[2]).toBe(flex);
    expect(recalcUpsRoute(flex)).toBe(flex);
  });

  it("5. la migración no toca otras claves", () => {
    const cfg = { ups_tarifa_hora: 23 };
    expect(migrate({ schemaVersion: 2, data: cfg }, KEY_CONFIG)).toBe(cfg);
  });
});
