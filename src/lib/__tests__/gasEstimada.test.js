import { describe, it, expect } from "vitest";
import { consumoReal, precioGalon, costoMilla, gasolinaEstimadaDia } from "../gasEstimada.js";
import { resumenRango, gasolinaRango, porDia } from "../resumen.js";
import { validateFuelup, makeFuelup } from "../fuel.js";
import { makeShift } from "../platforms.js";

// Criterios de docs/criterios-gasolina-dia-estimada.md. Datos de ejemplo.
const f = (fecha, odometro, galones, costo, vehiculo = "kia") => ({ fecha, odometro, galones, costo, vehiculo });
const t = (fecha, millas, vehiculo = "tucson", pago = 100) =>
  makeShift({ plataforma: "uber", vehiculo, fecha, pago: String(pago), propina: "0", millas: String(millas) });

describe("1. consumo real por carro", () => {
  it("millas ÷ galones sin el primer llenado", () => {
    const fs = [f("2026-10-01", 1000, 10, 35), f("2026-10-05", 1250, 10, 35), f("2026-10-09", 1500, 10, 35)];
    expect(consumoReal(fs, "kia")).toBe(25);
  });
  it("un hueco > 600 mi corta el tramo; tramos < 300 mi no cuentan", () => {
    const fs = [
      f("2026-09-01", 1000, 5, 20), f("2026-09-05", 1400, 20, 70), // tramo viejo: 20 mpg
      f("2026-10-01", 3000, 5, 20), f("2026-10-02", 3100, 10, 35), // 100 mi: no cuenta
    ];
    expect(consumoReal(fs, "kia")).toBe(20);
  });
  it("toma los tramos más recientes hasta 2000 mi", () => {
    const fs = [
      f("2026-07-01", 0, 10, 35), f("2026-07-30", 500, 50, 175), // viejo: 10 mpg
      f("2026-10-01", 2000, 10, 35), f("2026-10-20", 2500, 20, 70), f("2026-11-10", 3000, 20, 70), f("2026-11-30", 3500, 20, 70),
      f("2026-12-10", 4000, 20, 70), f("2026-12-20", 4500, 20, 70), // reciente: 2500 mi / 100 gal = 25
    ];
    expect(consumoReal(fs, "kia")).toBe(25);
  });
  it("sin carro cuenta como Kia; cada carro va aparte; sin datos: null", () => {
    const fs = [{ ...f("2026-10-01", 1000, 10, 35), vehiculo: undefined }, f("2026-10-05", 1400, 20, 70)];
    expect(consumoReal(fs, "kia")).toBe(20);
    expect(consumoReal(fs, "tucson")).toBeNull();
  });
});

describe("2. precio por galón", () => {
  it("los 30 días hasta ese día; si no, los 5 últimos", () => {
    const fs = [f("2026-10-01", null, 10, 40), f("2026-11-20", null, 10, 35), f("2026-11-25", null, 10, 33)];
    expect(precioGalon(fs, "2026-12-01")).toBe(3.4);
    expect(precioGalon([f("2026-01-01", null, 10, 30)], "2026-12-01")).toBe(3);
    expect(precioGalon([{ fecha: "2026-11-30", costo: 30 }], "2026-12-01")).toBeNull();
  });
});

const fuelups = [
  f("2026-10-01", 80000, 10, 35, "tucson"), f("2026-10-20", 81000, 40, 140, "tucson"), // 25 mpg, $3.50
  f("2026-11-20", null, 10, 35, "kia"),
  { fecha: "2026-12-01", costo: 21.13, vehiculo: "kia" },
  { fecha: "2026-11-30", costo: 42.02, vehiculo: "tucson" },
];
const config = { mpg: 17, tucson_mpg: 25, gas_price: 3.7 };

describe("3-4. día estimado, semana pagada", () => {
  const datos = { routes: [t("2026-11-30", 65), t("2026-12-01", 100)], fuelups, config };
  it("día = millas × precio ÷ consumo del carro", () => {
    expect(gasolinaEstimadaDia(datos, "2026-12-01").total).toBe(14);
    expect(gasolinaRango(datos, "2026-12-01", "2026-12-01")).toBe(14);
    expect(resumenRango(datos, "2026-12-01", "2026-12-01").deducciones.gasolina).toBe(14);
    expect(porDia(datos, "2026-11-30", "2026-12-01").map((x) => x.gasolina)).toEqual([9.1, 14]);
  });
  it("semana y mes: lo pagado", () => {
    expect(resumenRango(datos, "2026-11-30", "2026-12-06").deducciones.gasolina).toBe(63.15);
    expect(resumenRango(datos, "2026-12-01", "2026-12-31").deducciones.gasolina).toBe(21.13);
  });
  it("sin consumo medido: el de Ajustes", () => {
    const d = { routes: [t("2026-12-01", 17, "kia")], fuelups, config };
    expect(gasolinaEstimadaDia(d, "2026-12-01").total).toBe(3.5);
  });
  it("5. el día trae el detalle por carro", () => {
    const r = resumenRango(datos, "2026-12-01", "2026-12-01");
    expect(r.gasEstimada.carros[0]).toMatchObject({ vehiculo: "tucson", millas: 100, costo: 14, mpg: 25, precio: 3.5 });
    expect(resumenRango(datos, "2026-11-30", "2026-12-06").gasEstimada).toBeUndefined();
  });
  it("6. por turno: $/mi de su carro", () => {
    expect(costoMilla({ fuelups, config }, "tucson", "2026-12-01").porMilla).toBe(0.14);
  });
});

describe("7. galones al apuntar gasolina", () => {
  it("$ y galones sin odómetro se aceptan y se guardan", () => {
    expect(validateFuelup({ costo: "30", galones: "8.5", fecha: "2026-12-02" }, []).ok).toBe(true);
    expect(validateFuelup({ costo: "30", galones: "0", fecha: "2026-12-02" }, []).ok).toBe(false);
    expect(makeFuelup({ fecha: "2026-12-02", costo: "30", galones: "8.5", vehiculo: "tucson" }).galones).toBe(8.5);
  });
});
