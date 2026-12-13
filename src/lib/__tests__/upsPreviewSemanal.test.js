import { describe, it, expect } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { makeShift, recalcUpsSemanas, upsPagoEnSemana } from "../platforms.js";
import ShiftForm from "../../components/earnings/ShiftForm.jsx";
import ShiftCard from "../../components/earnings/ShiftCard.jsx";
import { DEFAULT_CONFIG } from "../constants.js";

const T = { hora: 23, milla: 0.76, retencionPct: 15.9 };
const turno = (fecha, horaInicio, horaFin, millas) =>
  makeShift({ plataforma: "ups", fecha, horaInicio, horaFin, millas: String(millas), upsTarifas: T });

// Lunes–viernes inventados: 38.18 h normales (como el talón: 40 − 1.82).
const lunVie = () => [
  turno("2026-12-07", "06:00", "15:30", 60),
  turno("2026-12-08", "07:00", "15:00", 55),
  turno("2026-12-09", "07:00", "15:00", 50),
  turno("2026-12-10", "07:00", "15:00", 52),
  turno("2026-12-11", "08:00", "14:11", 40),
];
// Sábado de la captura de Rey: 10:59–18:48 = 7.82 h, 57 mi.
const SAB = { fecha: "2026-12-12", horaInicio: "10:59", horaFin: "18:48", millas: 57 };

describe("UPS: vista previa con overtime semanal (criterios-ups-preview-semanal.md)", () => {
  it("1. sábado de la captura: 1.82 h normales + 6.00 h overtime, te queda $252.61", () => {
    const p = upsPagoEnSemana(lunVie(), { fecha: SAB.fecha, horaInicio: SAB.horaInicio, horas: 7.82, millas: SAB.millas, tarifas: T });
    expect(p.horasNormales).toBe(1.82);
    expect(p.brutoNormal).toBe(41.86);
    expect(p.horasExtra).toBe(6);
    expect(p.brutoExtra).toBe(207);
    expect(p.retenido).toBe(39.57);
    expect(p.reembolso).toBe(43.32);
    expect(p.neto).toBe(252.61);
    // Igual que el turno guardado.
    const guardado = recalcUpsSemanas([...lunVie(), turno(SAB.fecha, SAB.horaInicio, SAB.horaFin, SAB.millas)]).at(-1);
    expect(guardado.ups.neto).toBe(p.neto);
  });

  it("2. al editar un turno guardado no se cuenta dos veces", () => {
    const sab = turno(SAB.fecha, SAB.horaInicio, SAB.horaFin, SAB.millas);
    const rutas = recalcUpsSemanas([...lunVie(), sab]);
    const p = upsPagoEnSemana(rutas, { id: sab.id, fecha: SAB.fecha, horaInicio: SAB.horaInicio, horas: 7.82, millas: SAB.millas, tarifas: T });
    expect(p.horasNormales).toBe(1.82);
    expect(p.horasExtra).toBe(6);
  });

  it("3. sin otros turnos en la semana: solo overtime diario, como antes", () => {
    const p = upsPagoEnSemana([], { fecha: SAB.fecha, horaInicio: SAB.horaInicio, horas: 9, millas: 0, tarifas: T });
    expect(p.horasNormales).toBe(8);
    expect(p.horasExtra).toBe(1);
  });

  it("1b. el formulario (turno nuevo y edición) muestra el overtime semanal", () => {
    const sab = turno(SAB.fecha, SAB.horaInicio, SAB.horaFin, SAB.millas);
    const rutas = recalcUpsSemanas([...lunVie(), sab]);
    const edit = renderToStaticMarkup(React.createElement(ShiftForm, { initial: rutas.at(-1), routes: rutas, upsTarifas: T, onSubmit: () => {} }));
    expect(edit).toContain("Horas (1.82 h × $23.00)");
    expect(edit).toContain("Overtime (6 h × $34.50)");
    expect(edit).toContain("$252.61");
  });

  it("4. al editar desde la tarjeta, la tarjeta pasa los turnos al formulario", () => {
    const sab = turno(SAB.fecha, SAB.horaInicio, SAB.horaFin, SAB.millas);
    const rutas = recalcUpsSemanas([...lunVie(), sab]);
    // La tarjeta muestra el formulario solo al pulsar editar; se comprueba
    // que acepta la lista de turnos y la usa (abierto por defecto en test).
    const html = renderToStaticMarkup(React.createElement(ShiftCard, { route: rutas.at(-1), routes: rutas, config: DEFAULT_CONFIG, onSave: () => {}, onDelete: () => {}, defaultEditing: true }));
    expect(html).toContain("Overtime (6 h × $34.50)");
  });
});
