# UPS: la vista previa del formulario aplica el overtime semanal

Escritos ANTES de implementar (13-dic-2026). No se cambian tras ver resultados.

## Pedido de Rey
"No está bien, sigue sin pagar las horas de overtime del sábado." Su captura
es el formulario de Turnos con UPS: sábado 12-dic 10:59–18:48 (7.82 h),
57 mi, que muestra 7.82 h × $23 = $179.86, impuestos −$28.60, millas $43.32,
te queda $194.58. Ninguna hora sale como overtime.

## Causa
La vista previa del formulario (`ShiftForm.jsx`) calcula el turno solo, con
`upsPay`, sin mirar los demás turnos UPS de la semana. Al guardar sí se aplica
la regla semanal (`recalcUpsSemanas`), pero el formulario enseña otra cifra.
Ya estaba anotado como pendiente en el informe del overtime semanal.

## Suposiciones (declaradas)
- No veo los datos guardados de Rey. Los tests usan lunes–viernes inventados
  con 38.18 h normales, como el talón (40 − 1.82). Lo que salga en su teléfono
  depende de las horas de lunes a viernes que tenga guardadas en RUTA.
- Rey tiene 7.82 h el sábado en RUTA; el talón de UPS pagó 8.07 h. Con 7.82 h
  el overtime no puede dar 6.25 h ($215.63), sino 6.00 h. Se informa, no se
  ajusta: las horas las pone Rey.

## Criterios
1. Turno del sábado 12-dic 10:59–18:48, 57 mi, con lunes–viernes de 38.18 h
   normales: la vista previa muestra **1.82 h normales = $41.86** y
   **6.00 h overtime = $207.00**, impuestos **$39.57** (15.9 % de $248.86),
   millas **$43.32**, te queda **$252.61**. Las mismas cifras que el turno
   guardado.
2. Al editar un turno ya guardado, la vista previa no cuenta ese turno dos veces.
3. Un turno nuevo sin otros turnos UPS en la semana sigue mostrando solo el
   overtime diario, como antes.
4. Al editar desde la tarjeta del turno, la vista previa también aplica la
   regla semanal.
5. `npx vitest run` en verde y `npm run build` sin errores.
