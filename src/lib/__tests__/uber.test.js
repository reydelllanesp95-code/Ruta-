import { describe, it, expect } from "vitest";
import { readCapture, applyCapture, parseUberText, readUberCaptures } from "../captura.js";
import { makeShift, ACTIVE_PLATFORMS, SHIFT_PLATFORMS, platformLabel } from "../platforms.js";
import { columnaMarcada } from "../uberBarra.js";
import { APP_COLOR, APP_BADGE } from "../../components/earnings/ui.jsx";

// Lecturas reales (tesseract) de las capturas de Rey. LUN_MAL y MAR_MAL traen
// importes mal leídos: «$350», «$200», «87000», «$1001». LUN es una lectura
// buena de la foto del lunes (con la gráfica).
const LIMPIA = `£ 30 nov-7 dic ~ O)
Estadisticas
Conectado Viajes
2h 49m 5
Puntos
13
Desglose
Tarifa neta $35.72
Incentivos $35.00
Monto propina $2.00
Ganancias totales $72.72`;
const LUN_MAL = `€ 30nov-7 dic - e)
30 1 2 3 4 5 6
Lun. Mar. Mié. Jue. Vie. Sáb. Dom.
Estadísticas
Conectado Viajes
2h 49 m 5
Puntos
13
Desglose
Tarifa neta $35.72
Incentivos. $350 —
Monto propina $200
Ganancias totales $72.72`;
const LUN = LUN_MAL.replace("$350 —", "$35.00").replace("$200", "$2.00");
const MAR_MAL = `€ 30nov-7 dic - e)
30 1 2 3 4 5 6
Lun. Mar. Mié. Jue. Vie. Sáb. Dom.
Estadísticas
Conectado Viajes
3h 26m 8
Puntos
16
Desglose
Tarifa neta $62.22
Incentivos 87000 ~—
Monto propina $1001
Ganancias totales $142.23`;

const MIE = new Date(2026, 11, 2, 0, 7);
const LUN_NOCHE = new Date(2026, 10, 30, 19, 39);

describe("Uber es una plataforma", () => {
  it("se puede elegir y tiene color", () => {
    expect(ACTIVE_PLATFORMS).toContain("uber");
    expect(SHIFT_PLATFORMS).toContain("uber");
    expect(platformLabel("uber")).toBe("Uber");
    expect(APP_COLOR.uber).toBeTruthy();
    expect(APP_BADGE.uber).toBeTruthy();
  });
});

describe("criterio 1-2: cada foto es el día de su barra marcada", () => {
  const r = readUberCaptures([{ text: LUN, diaIdx: 0 }, { text: MAR_MAL, diaIdx: 1 }], [], MIE);
  it("lunes y martes, sin restar uno del otro", () => {
    expect(r.ok).toBe(true);
    expect(r.plan.total).toBe(214.95);
    const c = r.plan.cambios.map((x) => [x.tipo, x.fecha, x.pago, x.propina, x.horas]);
    expect(c).toEqual([
      ["nuevo", "2026-11-30", 70.72, 2, 2.82],
      ["nuevo", "2026-12-01", 132.22, 10.01, 3.43],
    ]);
    expect(r.graves).toBe(0);
  });
  it("al aplicar quedan dos registros con su total", () => {
    const next = applyCapture("uber", [], r.plan, { vehiculo: "kia" });
    expect(next.map((x) => [x.fecha, x.ganancia])).toEqual([["2026-11-30", 72.72], ["2026-12-01", 142.23]]);
  });
});

describe("criterio 3: lo ya guardado no se duplica", () => {
  const lunes = makeShift({ plataforma: "uber", fecha: "2026-11-30", vehiculo: "kia", pago: 70.72, propina: 2 });
  lunes.horas = 2.82;
  it("lunes ya estaba; solo entra el martes", () => {
    const r = readUberCaptures([{ text: LUN, diaIdx: 0 }, { text: MAR_MAL, diaIdx: 1 }], [lunes], MIE);
    expect(r.plan.sinCambios).toBe(1);
    expect(r.plan.cambios.map((x) => x.fecha)).toEqual(["2026-12-01"]);
    const next = applyCapture("uber", [lunes], r.plan, { vehiculo: "kia" });
    const otra = readUberCaptures([{ text: LUN, diaIdx: 0 }, { text: MAR_MAL, diaIdx: 1 }], next, MIE);
    expect(otra.plan.cambios).toHaveLength(0);
    expect(otra.plan.sinCambios).toBe(2);
  });
});

describe("criterio 4: sin saber qué barra está marcada", () => {
  it("texto pegado en la semana: hoy, con aviso", () => {
    const r = readCapture(LIMPIA, [], LUN_NOCHE);
    expect(r.plan.cambios[0].fecha).toBe("2026-11-30");
    expect(r.avisos.join(" ")).toMatch(/no vi qué día/);
  });
  it("semana que ya pasó: el domingo, con aviso", () => {
    const r = readCapture(LIMPIA, [], new Date(2026, 11, 10));
    expect(r.plan.cambios[0].fecha).toBe("2026-12-06");
    expect(r.avisos.join(" ")).toMatch(/no vi qué día/);
  });
});

describe("criterio 5: importes mal leídos", () => {
  it("deduce incentivos solo si sus cifras están en lo leído", () => {
    const r = parseUberText(MAR_MAL, MIE, 1);
    expect([r.ok, r.pago, r.propina, r.total]).toEqual([true, 132.22, 10.01, 142.23]);
  });
  it("«$350» por $35.00 no se acepta (3500 no está en 350)", () => {
    const r = parseUberText(LUN_MAL, MIE, 0);
    expect(r.ok).toBe(false);
  });
  it("si lo deducido no aparece en lo leído, no entra", () => {
    const r = parseUberText(MAR_MAL.replace("87000", "$12.34"), MIE, 1);
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/no lo puse/);
  });
  it("un día malo no tumba los otros", () => {
    const r = readUberCaptures([{ text: LUN, diaIdx: 0 }, { text: MAR_MAL.replace("$142.23", "$999.99"), diaIdx: 1 }], [], MIE);
    expect(r.ok).toBe(true);
    expect(r.plan.cambios.map((x) => x.fecha)).toEqual(["2026-11-30"]);
    expect(r.graves).toBeGreaterThan(0);
  });
  it("importes en columna aparte se leen por orden", () => {
    const col = "30 nov - 7 dic\nConectado\n2 h 49 m\nDesglose\nTarifa neta\nIncentivos\nMonto propina\nGanancias totales\n$35.72\n$35.00\n$2.00\n$72.72";
    const r = parseUberText(col, LUN_NOCHE, 0);
    expect([r.ok, r.pago, r.propina, r.total]).toEqual([true, 70.72, 2, 72.72]);
  });
});

describe("barra marcada en la foto", () => {
  // Foto sintética 1179×2556 como la de Rey: fondo gris, barras oscuras y la marcada en azul.
  function foto(marcada) {
    const W = 1179, H = 2556, d = new Uint8ClampedArray(W * H * 4).fill(28);
    for (let k = 0; k < 7; k++) {
      const cx = Math.round(W * (0.106 + 0.131 * k));
      const azul = k === marcada;
      for (let y = 420; y < 605; y++) for (let x = cx - 48; x < cx + 48; x++) {
        const i = (y * W + x) * 4;
        [d[i], d[i + 1], d[i + 2]] = azul ? [54, 145, 251] : [33, 51, 72];
      }
    }
    return [d, W, H];
  }
  it("encuentra cada día", () => {
    for (let k = 0; k < 7; k++) expect(columnaMarcada(...foto(k))).toBe(k);
  });
  it("sin barra azul: null", () => {
    expect(columnaMarcada(...foto(-1))).toBeNull();
  });
});
