# Criterios previos — Uber: el día de la barra marcada (2-dic-2026)

Rey mandó dos capturas de la misma pantalla de Uber («30 nov - 7 dic») con
la gráfica de barras arriba: una con el lunes 30 marcado en azul ($72.72,
5 viajes, 2 h 49 m) y otra con el martes 1 marcado ($142.23, 8 viajes,
3 h 26 m). Los números son DEL DÍA MARCADO, no de la semana: el martes es
mayor en todo y su barra es más alta. La suposición de
criterios-captura-uber.md (totales de la semana, guardar la diferencia en
hoy) estaba equivocada; esta pieza la reemplaza. Lo comprobado allí sobre
leer el desglose sigue valiendo.

Criterios (se fijan ANTES de programar; no se tocan tras ver resultados):

1. El día sale de la barra azul de la foto: lunes 30 → 2026-11-30, martes 1
   → 2026-12-01, aunque se suban el miércoles 2.
2. Eligiendo las dos fotos juntas: 2 registros de Uber, 30 nov $72.72
   (pago $70.72 + propina $2.00, 2.82 h) y 1 dic $142.23 (pago $132.22 +
   propina $10.01, 3.43 h). Total leído $214.95. No se resta un día del otro.
3. Si el lunes ya está guardado con $72.72: «ya estaba bien» para el lunes,
   1 cambio para el martes. Subirlas otra vez: 0 cambios.
4. Si no se ve qué barra está marcada (texto pegado, o la gráfica no sale en
   la foto): va al día de hoy si cae en esa semana, si no al domingo de esa
   semana, siempre con aviso para cambiarlo.
5. Importes mal leídos («$200», «$1001», «87000», «$350»): solo se aceptan si
   tarifa + incentivos + propina = total. Se puede deducir UNA línea como
   total menos las otras, solo si sus cifras aparecen en lo que leyó el
   lector en esa línea (p. ej. 70.00 → «7000» dentro de «87000»). Si no
   cuadra, ese día no entra y avisa; los demás días sí.
6. Flex, Lyft y lo anterior siguen en verde (tests); tests y build en verde.
7. En navegador tamaño iPhone, eligiendo las dos fotos reales de Rey a la
   vez con el lector de fotos de la app: Uber · total $214.95, los dos días
   de arriba, sin errores de JavaScript.
