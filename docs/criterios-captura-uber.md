# Criterios previos — Captura de Uber (30-nov-2026)

Rey empieza con Uber y manda la pantalla «Estadísticas» de Ganancias de Uber:
semana «30 nov - 7 dic», Conectado 2 h 49 m, Viajes 5, Puntos 13, Tarifa neta
$35.72, Incentivos $35.00, Monto propina $2.00, Ganancias totales $72.72.
Quiere subirla en RUTA igual que las de Flex y Lyft.

Esa pantalla da los totales de la SEMANA (acumulados), no por día. Decisión:
RUTA guarda la diferencia entre la semana de la captura y lo de Uber que ya
tenga apuntado en esa semana, y la pone en el día de hoy (si hoy cae en esa
semana). Así, subir la misma captura más tarde en la semana solo añade lo
nuevo, y subirla dos veces no duplica.

Criterios (se fijan ANTES de programar; no se tocan tras ver resultados):

1. Uber existe como plataforma (se puede elegir al añadir un turno a mano,
   tiene su color y sale en los resúmenes por app). Sin amarillo.
2. Con el texto de esa captura y hoy = 30 nov 2026, sin nada de Uber
   guardado: 1 registro nuevo de Uber el 30 nov con pago $70.72 (tarifa neta
   + incentivos), propina $2.00, total $72.72, horas 2.82 (conectado), nota
   con 5 viajes. Los «Puntos» no se cuentan como dinero.
3. Si la suma tarifa + incentivos + propina no da el total, no entra nada y
   avisa.
4. Leer la misma captura otra vez: «ya estaba bien», 0 cambios.
5. Si ya hay Uber guardado otro día de esa semana (p. ej. $20 el lunes y la
   captura se sube el martes con total $72.72), el martes recibe $52.72; y si
   lo guardado ya pasa del total de la captura, no entra nada y avisa.
6. Si hoy no cae en la semana de la captura (semana pasada), no se adivina el
   día: lo pone en el último día de esa semana que ya tenga Uber, o si no hay
   ninguno, en el domingo de esa semana, con aviso para que lo cambie si fue
   otro día.
7. Las capturas de Flex y Lyft siguen leyéndose igual (todos los tests de
   antes en verde).
8. Tests y build en verde; en el navegador de prueba (tamaño iPhone), la foto
   real de Rey leída con el lector de fotos de la app da Uber · $72.72 sin
   errores de JavaScript.
