import { describe, it, expect } from "vitest";
import { readCapture, applyCapture, parseUberText } from "../captura.js";
import { makeShift, ACTIVE_PLATFORMS, SHIFT_PLATFORMS, platformLabel } from "../platforms.js";
import { APP_COLOR, APP_BADGE } from "../../components/earnings/ui.jsx";

// Texto real leído (tesseract) de la captura de Rey del 30 nov 2026.
const CAPTURA = `£ 30 nov-7 dic ~ O)

Estadisticas

Conectado Viajes

2h 49m 5

Puntos

13

Cómo calculamos las estadísticas

Desglose
Tarifa neta $35.72

Incentivos $35.00
Monto propina $2.00

Ganancias totales $72.72

Desglose de la tarifa`;

const LUN = new Date(2026, 10, 30, 19, 39);
const MAR = new Date(2026, 11, 1, 20, 0);

describe("criterio 1: Uber es una plataforma", () => {
  it("se puede elegir y tiene color", () => {
    expect(ACTIVE_PLATFORMS).toContain("uber");
    expect(SHIFT_PLATFORMS).toContain("uber");
    expect(platformLabel("uber")).toBe("Uber");
    expect(APP_COLOR.uber).toBeTruthy();
    expect(APP_BADGE.uber).toBeTruthy();
  });
});

describe("criterio 2: captura de la semana sin nada guardado", () => {
  it("crea el día de hoy con $70.72 + $2.00 y 2.82 h", () => {
    const r = readCapture(CAPTURA, [], LUN);
    expect(r.ok).toBe(true);
    expect(r.plataforma).toBe("uber");
    expect(r.plan.total).toBe(72.72);
    expect(r.plan.cambios).toHaveLength(1);
    const c = r.plan.cambios[0];
    expect([c.tipo, c.fecha, c.pago, c.propina, c.horas]).toEqual(["nuevo", "2026-11-30", 70.72, 2, 2.82]);
    expect(c.nota).toContain("5 viaje");
    const next = applyCapture("uber", [], r.plan, { vehiculo: "kia" });
    expect(next).toHaveLength(1);
    expect([next[0].plataforma, next[0].ganancia, next[0].horas]).toEqual(["uber", 72.72, 2.82]);
    expect(r.graves).toBe(0);
  });
});

describe("criterio 3: si no cuadra, no entra", () => {
  it("lectura mala ($500 en vez de $35.00) se rechaza", () => {
    const mala = CAPTURA.replace("$35.00", "$500");
    const r = readCapture(mala, [], LUN);
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/no lo puse/);
  });
  it("importes en columnas aparte se leen por orden", () => {
    const col = "30 nov - 7 dic\nConectado\n2 h 49 m\nDesglose\nTarifa neta\nIncentivos\nMonto propina\nGanancias totales\n$35.72\n$35.00\n$2.00\n$72.72";
    const r = parseUberText(col, LUN);
    expect(r.ok).toBe(true);
    expect([r.pago, r.propina, r.total]).toEqual([70.72, 2, 72.72]);
  });
});

describe("criterio 4: leer la misma captura dos veces", () => {
  it("no cambia nada", () => {
    const r1 = readCapture(CAPTURA, [], LUN);
    const guardado = applyCapture("uber", [], r1.plan, { vehiculo: "kia" });
    const r2 = readCapture(CAPTURA, guardado, LUN);
    expect(r2.ok).toBe(true);
    expect(r2.plan.cambios).toHaveLength(0);
    expect(r2.plan.sinCambios).toBe(1);
  });
});

describe("criterio 5: ya hay Uber otro día de la semana", () => {
  const lunes = makeShift({ plataforma: "uber", fecha: "2026-11-30", vehiculo: "kia", pago: 18, propina: 2 });
  it("el martes recibe solo la diferencia", () => {
    const r = readCapture(CAPTURA, [lunes], MAR);
    const c = r.plan.cambios[0];
    expect([c.tipo, c.fecha, c.pago, c.propina]).toEqual(["nuevo", "2026-12-01", 52.72, 0]);
  });
  it("si lo guardado pasa del total, no entra y avisa", () => {
    const grande = makeShift({ plataforma: "uber", fecha: "2026-11-30", vehiculo: "kia", pago: 90, propina: 0 });
    const r = readCapture(CAPTURA, [grande], MAR);
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/pasa de lo que dice la captura/);
  });
});

describe("criterio 6: semana que ya pasó", () => {
  const despues = new Date(2026, 11, 10);
  it("sin Uber guardado: domingo de esa semana, con aviso", () => {
    const r = readCapture(CAPTURA, [], despues);
    expect(r.plan.cambios[0].fecha).toBe("2026-12-06");
    expect(r.avisos.join(" ")).toMatch(/ya pasó/);
  });
  it("con Uber guardado: el último día que lo tenga", () => {
    const mie = makeShift({ plataforma: "uber", fecha: "2026-12-02", vehiculo: "kia", pago: 10, propina: 0 });
    const r = readCapture(CAPTURA, [mie], despues);
    const c = r.plan.cambios[0];
    expect([c.tipo, c.fecha, c.bloques[0].despues.pago]).toEqual(["actualizar", "2026-12-02", 70.72]);
  });
});
