# UPS: overtime después de 8 horas

Escritos ANTES de implementar (3-dic-2026). No se cambian tras ver resultados.

## Pedido de Rey
RUTA paga todas las horas de UPS a $23. Las horas después de las 8 del día son
overtime y deben pagarse más.

## Suposiciones (declaradas)
- Overtime = horas por encima de 8 en el turno, pagadas a **1.5×** la tarifa
  (tiempo y medio). Se confirma con el primer cheque real.
- Un turno UPS por día (el límite de 8 h se aplica a cada turno).
- La retención (18 %) se aplica a todo el bruto de horas, normales + overtime.
  Las millas siguen sin impuestos.

## Criterios
1. Caso del 3-dic (10:20–20:26 = 10.1 h, 84 mi, $23/h, $0.70/mi, 18 %):
   8 h normales = **$184.00**, 2.1 h extra × $34.50 = **$72.45**,
   bruto horas **$256.45**, impuestos **$46.16**, millas **$58.80**,
   te queda **$269.09**.
2. Turno de 8 h o menos no cambia: caso del 25-nov (13:00–18:15, 35 mi)
   sigue dando **$123.51** y 0 h extra.
3. Exactamente 8 h → 0 h extra.
4. El desglose del formulario y de la tarjeta del turno muestran la línea de
   overtime solo cuando hay horas extra.
5. Turnos UPS ya guardados con más de 8 h se recalculan una vez al abrir la
   app (con sus tarifas congeladas) y su ganancia pasa a incluir el overtime;
   los de 8 h o menos y el resto de datos no cambian.
6. `npm test` en verde (todos los tests previos siguen pasando) y
   `npm run build` sin errores.
