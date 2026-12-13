# UPS: overtime semanal (40 h) y millas a $0.76

Escritos ANTES de implementar (13-dic-2026). No se cambian tras ver resultados.

## Pedido de Rey (confirmado con su talón de UPS)
1. Overtime diario (ya en RUTA, no cambia): lo que pase de 8 h en el día se
   paga a 1.5× = $34.50/h.
2. Overtime semanal (nuevo): solo las horas normales (hasta 8 por día) cuentan
   para las 40 h de la semana lunes–domingo; el overtime diario NO cuenta.
   Cuando las horas normales de la semana llegan a 40, todas las horas que
   siguen esa semana se pagan como overtime a $34.50/h.
3. Millas: $0.76 por milla, no $0.70.

## Suposiciones (declaradas)
- Orden dentro de la semana: por fecha y luego por hora de entrada.
- Si hay dos turnos UPS el mismo día, el límite de 8 h normales es del día.
- Las tarifas congeladas de cada turno se respetan, salvo la milla: los turnos
  y la config que tengan $0.70 (el valor por defecto anterior) pasan a $0.76.
  Otro valor puesto a mano se respeta.
- El reparto de horas de la semana se recalcula cada vez que se guardan los
  turnos (añadir, editar, borrar, importar), porque un turno cambia el pago de
  los que vienen después en esa semana.
- No tengo los horarios reales de lunes a viernes de esa semana: los tests usan
  horarios inventados que suman 38.18 h normales (viernes < 8 h), que es lo que
  implica el talón (40 − 1.82). Lunes lleva overtime diario para comprobar que
  no cuenta para las 40.
- Turno sin fecha válida (solo en datos de prueba viejos): se calcula solo, sin
  semana.

## Criterios
1. Semana 7–13 dic 2026, sábado 12-dic 07:00–15:04 (8.07 h), 57 mi, $23/h,
   $0.76/mi, 15.9 %: **1.82 h normales = $41.86**, **6.25 h overtime =
   $215.63**, millas **$43.32**. Bruto horas $257.49, impuestos $40.94
   (15.9 % solo sobre horas), te queda **$259.87**.
2. El overtime diario del lunes (1.5 h) no cuenta para las 40: lunes paga
   8 h normales + 1.5 h overtime, como hoy.
3. Un turno UPS el domingo 13-dic de esa semana es todo overtime; el lunes
   14-dic empieza semana nueva (8 h normales).
4. Añadir, editar o borrar un turno de la semana recalcula los de después
   (p. ej. borrar el viernes devuelve horas normales al sábado).
5. Valor por defecto de la milla: $0.76. Config guardada con 0.70 pasa a 0.76.
6. Migración (esquema 4 → 5) al abrir la app: los turnos UPS guardados se
   recalculan con la regla semanal y la milla 0.70 → 0.76. Turnos de otras
   plataformas no cambian.
7. La tarjeta del turno UPS muestra horas normales y horas de overtime por
   separado, con su monto.
8. `npx vitest run` en verde y `npm run build` sin errores.

## Tests previos que cambian (consecuencia directa, declarada antes)
- `ups.test.js`: el valor por defecto de la milla pasa de 0.70 a 0.76.
- `upsOvertime.test.js` y `upsRetencionCheque.test.js`: la cadena de
  migraciones ahora sigue hasta v5, que cambia la milla de 0.70 a 0.76; se
  actualizan los montos esperados tras la migración completa y "ya migrado"
  pasa a ser v5. Los cálculos de sus pasos intermedios no cambian.
