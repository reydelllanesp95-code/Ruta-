# UPS a mano: solo entrada, salida y millas

Escritos ANTES de implementar (28-nov-2026). No se cambian tras ver resultados.

## Pedido de Rey
En UPS solo quiere poner: hora de entrada, hora de salida y cuántas millas hizo.
Ni hora de salida/llegada a casa ni odómetro. Pidió revisar si las horas de UPS
son las de trabajo de verdad.

## Revisión (antes de tocar nada)
- Si un turno UPS tenía «Salí de casa» y «Llegué a casa», RUTA contaba esas
  horas puerta a puerta (incluido el viaje) en vez de las del turno, en
  Resumen, totales y rendimiento.
- En un día con jornada, Resumen restaba el solapamiento usando entrada–salida
  de UPS pero luego sumaba las horas puerta a puerta: se podían contar de más.

## Criterios
1. Las horas de un turno UPS son SIEMPRE de entrada a salida, aunque el turno
   guardado tenga salida/llegada a casa (turnos viejos). Test: UPS 13:00–18:15
   con salida de casa 12:20 y llegada 19:00 cuenta **5.25 h** en totales
   (earnings), Resumen y rendimiento.
2. El formulario de UPS (nuevo y al editar) muestra solo: fecha, entrada,
   salida, millas, nota (y vehículo). No muestra «Salí de casa», «Llegué a casa»
   ni los odómetros.
3. Al guardar un turno UPS se descartan salida/llegada a casa y odómetro, y las
   millas son las tecleadas (test: con odómetro 1000→1100 y millas 35, guarda
   35 millas y sin odómetro).
4. El pago de UPS no cambia: caso del 25-nov (13:00–18:15, 35 mi, $23/h,
   $0.70/mi, 18 %) sigue dando **$123.51**.
5. Las demás plataformas no cambian: los 281 tests previos siguen en verde.
6. `npm test` en verde y `npm run build` sin errores.
