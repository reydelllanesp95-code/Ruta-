# Criterios previos — Gasolina del día estimada por millas (2-dic-2026)

Rey quiere saber qué día rindió más: un día de 200 millas no puede salir
gratis porque la gasolina se echó al día siguiente. Decidió («dale, y que se
actualice»): la SEMANA, el MES y la META siguen restando lo pagado; el DÍA
resta millas × costo por milla del carro, marcado «estimado». El costo por
milla sale de sus propios llenados: consumo real del carro (galones y
odómetro) y precio por galón de sus llenados recientes. Al apuntar gasolina
puede poner los galones (opcional) para que el precio se mantenga al día.
Mantiene: semana/mes = pagado (criterios-gasolina-dia-pagado.md).

Criterios (se fijan ANTES de programar; no se tocan tras ver resultados):

1. Consumo real de un carro: llenados de ese carro con galones y odómetro,
   en tramos de llenados seguidos (hueco ≤ 600 mi; un hueco mayor es un
   llenado que no se apuntó y corta el tramo); cada tramo cuenta si tiene
   ≥ 300 mi; millas ÷ galones (sin los del primer llenado del tramo); se
   toman los tramos más recientes hasta juntar ≥ 2000 mi. Llenados sin carro
   = Kia. Con el respaldo real de Rey al 1 dic: Kia 21.1 mpg, Tucson 27.0.
   Sin datos: el consumo de Ajustes (Kia `mpg`, Tucson `tucson_mpg`).
2. Precio por galón: $ ÷ galones de los llenados con galones de los 30 días
   hasta ese día; si no hay, los 5 últimos con galones. Respaldo de Rey,
   1 dic: $3.49.
3. Gasolina de un día = suma de millas de reparto de ese día × precio ÷
   consumo de su carro. Respaldo de Rey, 1 dic (93 mi, Tucson): $12.03.
4. Semana, mes, año y meta siguen igual (pagado): semana 30 nov–6 dic del
   respaldo de Rey = $63.15.
5. En el día, la fila dice «estimada» y al tocarla explica millas × $/mi por
   carro y lista lo que se pagó ese día.
6. Cada turno (Turnos, Rinde) resta sus millas × $/mi de su carro.
7. Al apuntar gasolina hay un campo opcional de galones; se guarda.
8. Tests y build en verde; en navegador tamaño iPhone, con el respaldo real
   de Rey importado, el día 1 dic muestra gasolina estimada $12.03 y la
   semana $63.15, sin errores de JavaScript.

## Aclaración posterior (aprobada por Rey, 2-dic-2026)

Los criterios 3 y 8 decían $12.03. Ese número lo calculé al escribir el
criterio con valores redondeados (27.0 mpg y $3.494/gal). Con los valores
exactos que usa la app (27.04 mpg y $3.4939/gal) da $12.02. Rey aprobó
aceptar $12.02. El resto del criterio no cambia.
