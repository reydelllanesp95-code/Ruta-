import { describe, it, expect } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { validateShift, makeShift, shiftUpdate, recalcUpsSemanas } from "../platforms.js";
import { migrate } from "../storage.js";
import { KEY_ROUTES, KEY_CONFIG, DEFAULT_CONFIG } from "../constants.js";
import { sanitizeConfig, upsTarifasDe } from "../config.js";
import ShiftCard from "../../components/earnings/ShiftCard.jsx";

const T = { hora: 23, milla: 0.76, retencionPct: 15.9 };

function turno(fecha, horaInicio, horaFin, millas, tarifas = T) {
  const input = { plataforma: "ups", fecha, horaInicio, horaFin, millas: String(millas), upsTarifas: tarifas };
  expect(validateShift(input).ok).toBe(true);
  return makeShift(input);
}

// Semana 7–13 dic 2026. Lunes–viernes inventados: 8 + 8 + 8 + 8 + 6.18 = 38.18 h
// normales (el lunes tiene además 1.5 h de overtime diario que no cuentan).
function semana() {
  return [
    turno("2026-12-07", "06:00", "15:30", 60), // 9.5 h
    turno("2026-12-08", "07:00", "15:00", 55),
    turno("2026-12-09", "07:00", "15:00", 50),
    turno("2026-12-10", "07:00", "15:00", 52),
    turno("2026-12-11", "08:00", "14:11", 40), // 6.18 h
    turno("2026-12-12", "07:00", "15:04", 57), // 8.07 h
  ];
}
const porFecha = (rutas, f) => rutas.find((r) => r.fecha === f);

describe("UPS overtime semanal 40 h (criterios-ups-overtime-semanal.md)", () => {
  it("1. sábado 12-dic reproduce el talón: 1.82 h normales, 6.25 h overtime, 57 mi", () => {
    const sab = porFecha(recalcUpsSemanas(semana()), "2026-12-12");
    expect(sab.ups.horasPagadas).toBe(8.07);
    expect(sab.ups.horasNormales).toBe(1.82);
    expect(sab.ups.brutoNormal).toBe(41.86);
    expect(sab.ups.horasExtra).toBe(6.25);
    expect(sab.ups.brutoExtra).toBe(215.63);
    expect(sab.ups.reembolso).toBe(43.32);
    expect(sab.ups.brutoHoras).toBe(257.49);
    expect(sab.ups.retenido).toBe(40.94);
    expect(sab.ups.neto).toBe(259.87);
    expect(sab.ganancia).toBe(259.87);
    expect(sab.pagoBase).toBe(259.87);
  });

  it("2. el overtime diario del lunes no cuenta para las 40 h", () => {
    const rutas = recalcUpsSemanas(semana());
    const lun = porFecha(rutas, "2026-12-07");
    expect(lun.ups.horasNormales).toBe(8);
    expect(lun.ups.horasExtra).toBe(1.5);
    expect(porFecha(rutas, "2026-12-11").ups.horasNormales).toBe(6.18);
    expect(porFecha(rutas, "2026-12-11").ups.horasExtra).toBe(0);
  });

  it("3. domingo de esa semana es todo overtime; el lunes siguiente empieza de cero", () => {
    const rutas = recalcUpsSemanas([
      ...semana(),
      turno("2026-12-13", "08:00", "12:00", 20),
      turno("2026-12-14", "07:00", "15:00", 50),
    ]);
    const dom = porFecha(rutas, "2026-12-13");
    expect(dom.ups.horasNormales).toBe(0);
    expect(dom.ups.horasExtra).toBe(4);
    expect(dom.ups.brutoExtra).toBe(138);
    const lun14 = porFecha(rutas, "2026-12-14");
    expect(lun14.ups.horasNormales).toBe(8);
    expect(lun14.ups.horasExtra).toBe(0);
  });

  it("3b. el orden en que vienen guardados no importa (fecha y hora de entrada)", () => {
    const rutas = recalcUpsSemanas(semana().reverse());
    expect(porFecha(rutas, "2026-12-12").ups.horasNormales).toBe(1.82);
  });

  it("4. borrar o editar un turno recalcula los que vienen después en la semana", () => {
    const sinViernes = recalcUpsSemanas(semana().filter((r) => r.fecha !== "2026-12-11"));
    const sab = porFecha(sinViernes, "2026-12-12");
    expect(sab.ups.horasNormales).toBe(8);
    expect(sab.ups.horasExtra).toBe(0.07);

    const base = semana();
    const vie = base[4];
    const editado = { ...vie, ...shiftUpdate({ plataforma: "ups", fecha: vie.fecha, horaInicio: "08:00", horaFin: "12:00", millas: "40", upsTarifas: T }) };
    const rutas = recalcUpsSemanas(base.map((r) => (r.id === vie.id ? editado : r)));
    expect(porFecha(rutas, "2026-12-12").ups.horasNormales).toBe(4);
    expect(porFecha(rutas, "2026-12-12").ups.horasExtra).toBe(4.07);
  });

  it("4b. no toca turnos de otras plataformas y mantiene el orden", () => {
    const flex = { id: "f", plataforma: "flex", fecha: "2026-12-12", ganancia: 90 };
    const entrada = [flex, ...semana()];
    const out = recalcUpsSemanas(entrada);
    expect(out[0]).toBe(flex);
    expect(out.map((r) => r.id)).toEqual(entrada.map((r) => r.id));
  });

  it("5. milla por defecto $0.76 y config 0.70 → 0.76", () => {
    expect(DEFAULT_CONFIG.ups_tarifa_milla).toBe(0.76);
    expect(upsTarifasDe({}).milla).toBe(0.76);
    expect(sanitizeConfig({}).ups_tarifa_milla).toBe(0.76);
    expect(migrate({ schemaVersion: 4, data: { ups_tarifa_milla: 0.7, ups_retencion_pct: 15.9 } }, KEY_CONFIG))
      .toEqual({ ups_tarifa_milla: 0.76, ups_retencion_pct: 15.9 });
    expect(migrate({ schemaVersion: 4, data: { ups_tarifa_milla: 0.8 } }, KEY_CONFIG)).toEqual({ ups_tarifa_milla: 0.8 });
  });

  it("6. migración 4 → 5: recalcula los turnos guardados (semana + milla 0.76)", () => {
    const viejos = semana().map((r) => {
      // Como quedaron guardados antes: tarifa de milla 0.70 y solo overtime diario.
      const s = makeShift({ plataforma: "ups", fecha: r.fecha, horaInicio: r.horaInicio, horaFin: r.horaFin, millas: String(r.millas), upsTarifas: { ...T, milla: 0.7 } });
      return { ...s, id: r.id };
    });
    expect(porFecha(viejos, "2026-12-12").ups.horasExtra).toBe(0.07);
    const flex = { id: "f", plataforma: "flex", ganancia: 90 };
    const out = migrate({ schemaVersion: 4, data: [...viejos, flex] }, KEY_ROUTES);
    const sab = porFecha(out, "2026-12-12");
    expect(sab.ups.milla).toBe(0.76);
    expect(sab.ups.horasNormales).toBe(1.82);
    expect(sab.ups.horasExtra).toBe(6.25);
    expect(sab.ups.reembolso).toBe(43.32);
    expect(sab.ganancia).toBe(259.87);
    expect(out.at(-1)).toBe(flex);
    const yaV5 = migrate({ schemaVersion: 5, data: viejos }, KEY_ROUTES);
    expect(yaV5).toBe(viejos);
  });

  it("7. la tarjeta muestra horas normales y overtime por separado", () => {
    const sab = porFecha(recalcUpsSemanas(semana()), "2026-12-12");
    const html = renderToStaticMarkup(React.createElement(ShiftCard, { route: sab, config: DEFAULT_CONFIG, onSave: () => {}, onDelete: () => {} }));
    expect(html).toContain("1.82 h normales $41.86");
    expect(html).toContain("6.25 h overtime $215.63");
    expect(html).toContain("$43.32 millas");
  });
});
