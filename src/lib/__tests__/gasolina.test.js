import { describe, it, expect } from 'vitest';
import { resumenRango, gasolinaRango, detalleGastos, porDia } from '../resumen.js';
import { netaMeta } from '../meta.js';
import { makeShift } from '../platforms.js';

// Criterios de docs/criterios-gasolina-dia-pagado.md (reemplaza el reparto
// por millas de criterios-gasolina-pagada.md). Llenados reales de Rey.
const t = (fecha, millas, pago = 100, plataforma = 'flex') =>
  makeShift({ plataforma, vehiculo: 'kia', fecha, pago: String(pago), propina: '0', millas: String(millas) });

const fuelups = [
  { fecha: '2026-11-30', costo: 10.02, vehiculo: 'tucson' },
  { fecha: '2026-11-30', costo: 32, vehiculo: 'tucson' },
  { fecha: '2026-12-01', costo: 10.55, vehiculo: 'kia' },
  { fecha: '2026-12-01', costo: 10.58, vehiculo: 'kia' },
];
const datos = { routes: [t('2026-11-30', 65, 72.72, 'uber'), t('2026-12-01', 93, 142.23, 'uber')], fuelups };

describe('gasolina: el día que se paga', () => {
  it('1. día, semana y mes = lo pagado en el rango', () => {
    expect(gasolinaRango(datos, '2026-12-01', '2026-12-01')).toBe(21.13);
    expect(gasolinaRango(datos, '2026-11-30', '2026-11-30')).toBe(42.02);
    expect(gasolinaRango(datos, '2026-11-30', '2026-12-06')).toBe(63.15);
    expect(gasolinaRango(datos, '2026-12-01', '2026-12-31')).toBe(21.13);
    expect(resumenRango(datos, '2026-12-01', '2026-12-01').deducciones.gasolina).toBe(21.13);
  });
  it('2. día sin llenados no resta; semana sin trabajar sí', () => {
    const d = { routes: [t('2026-12-02', 50)], fuelups };
    expect(gasolinaRango(d, '2026-12-02', '2026-12-02')).toBe(0);
    expect(gasolinaRango({ routes: [], fuelups }, '2026-11-30', '2026-12-06')).toBe(63.15);
  });
  it('3. el detalle lista solo los llenados del rango', () => {
    const g = detalleGastos(datos, '2026-12-01', '2026-12-01').gasolina;
    expect(g.map((x) => x.monto)).toEqual([10.55, 10.58]);
    expect(porDia(datos, '2026-11-30', '2026-12-01').map((x) => x.gasolina)).toEqual([42.02, 21.13]);
  });
  it('5. la meta semanal resta la gasolina pagada en la semana', () => {
    const n = netaMeta(datos, '2026-11-30', '2026-12-06');
    expect(n.gastos.gasolina).toBe(63.15);
    expect(n.neta).toBe(151.8);
  });
  it('la barra resta peajes: $800 − $150 − $20 = $630', () => {
    const d = {
      routes: [t('2025-03-03', 0, 500), t('2025-03-04', 0, 300)],
      fuelups: [{ fecha: '2025-03-03', costo: 100 }],
      maints: [{ fecha: '2025-03-05', costo: 30 }],
      meals: [{ fecha: '2025-03-04', costo: 20 }],
      tolls: [{ fecha: '2025-03-04', monto: 20 }],
    };
    const n = netaMeta(d, '2025-03-03', '2025-03-09');
    expect(n.gastos.peajes).toBe(20);
    expect(n.neta).toBe(630);
  });
});
