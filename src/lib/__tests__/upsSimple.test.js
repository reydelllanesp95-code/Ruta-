import { describe, it, expect } from "vitest";
import { makeShift } from "../platforms.js";
import { aggregate, horasTrabajadas } from "../earnings.js";
import { resumenRango } from "../resumen.js";
import { rendimiento } from "../rendimiento.js";

const T = { hora: 23, milla: 0.7, retencionPct: 18 };
const base = { plataforma: "ups", fecha: "2026-11-25", horaInicio: "13:00", horaFin: "18:15", millas: "35", vehiculo: "kia", upsTarifas: T };

// Turno viejo guardado con salida/llegada a casa (antes el formulario las pedía).
const viejo = { ...makeShift(base), horasReales: 6.67, salidaCasa: "12:20", llegadaCasa: "19:00" };

describe("UPS: horas = entrada→salida", () => {
  it("ignora la salida/llegada a casa de turnos viejos", () => {
    expect(horasTrabajadas(viejo)).toBe(5.25);
  });
  it("totales, Resumen y rendimiento cuentan 5.25 h", () => {
    expect(aggregate([viejo]).total.horas).toBe(5.25);
    expect(resumenRango({ routes: [viejo] }, "2026-11-25", "2026-11-25").horas).toBe(5.25);
    const r = rendimiento({ routes: [viejo] }, "2026-11-25", 1);
    expect(JSON.stringify(r)).toContain('"horas":5.25');
  });
  it("las demás plataformas siguen usando puerta a puerta", () => {
    expect(horasTrabajadas({ plataforma: "flex", horas: 3, horasReales: 4 })).toBe(4);
  });
});

describe("UPS: al guardar solo entrada, salida y millas", () => {
  it("descarta casa y odómetro y guarda las millas tecleadas", () => {
    const s = makeShift({ ...base, salidaCasa: "12:20", llegadaCasa: "19:00", odoInicio: "1000", odoFin: "1100" });
    expect(s.millas).toBe(35);
    expect(s.odoInicio).toBeNull();
    expect(s.odoFin).toBeNull();
    expect(s.salidaCasa).toBe("");
    expect(s.llegadaCasa).toBe("");
    expect(s.horasReales).toBeNull();
    expect(Math.abs(s.ganancia - 123.51)).toBeLessThanOrEqual(0.01);
  });
});
