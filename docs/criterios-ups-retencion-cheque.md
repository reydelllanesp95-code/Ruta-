# UPS: retención real del primer cheque (15.9 %)

Escritos ANTES de implementar (10-dic-2026). No se cambian tras ver resultados.

## Pedido de Rey
El primer cheque de UPS (pay date 11-dic, semana 29-nov–5-dic) trae bruto de
horas $1,108.14 e impuestos $175.83 = 15.9 %. El 18 % era provisional. Pasar a
15.9 % la configuración y también los turnos UPS ya guardados.

## Suposiciones (declaradas)
- Solo se tocan los turnos UPS guardados con el 18 % provisional; un turno con
  otro % (puesto a mano) se respeta.
- La config solo pasa a 15.9 % si sigue en 18 (el provisional).
- Tarifas de hora ($23) y milla ($0.70) congeladas en cada turno no cambian.

## Criterios
1. Turno del 25-nov (5.25 h, 35 mi, $23, $0.70) recalculado a 15.9 %:
   bruto horas **$120.75**, impuestos **$19.20**, millas **$24.50**,
   te queda **$126.05**.
2. Turno con overtime del 3-dic (10.1 h, 84 mi): bruto horas **$256.45**,
   impuestos **$40.78**, millas **$58.80**, te queda **$274.47**.
3. Un turno UPS con un % distinto de 18 y los turnos de otras plataformas no
   cambian.
4. Config guardada con `ups_retencion_pct: 18` pasa a 15.9; otro valor se respeta.
   Config nueva (por defecto) arranca en 15.9.
5. La migración corre una sola vez al abrir la app (esquema 3 → 4).
6. `npx vitest run` en verde (todos los tests previos) y `npm run build` sin errores.
