# PWA: la app instalada carga la versión nueva

Escritos ANTES de implementar (13-dic-2026). No se cambian tras ver resultados.

## Pedido de Rey
RUTA instalada en el iPhone no pasa a la versión nueva: ni con el botón
Actualizar ni cerrándola del todo y abriéndola dos veces. Arreglar sin borrar
localStorage y sin borrar la app de la pantalla de inicio.

## Causa (reproducida con `node scripts/check-pwa-update.mjs`, Chromium)
- El service worker sirve `index.html` desde su copia guardada (precache).
  Al abrir la app se ve la versión vieja; la nueva solo entra cuando el
  service worker nuevo termina de instalarse en segundo plano, y hace falta
  otra apertura más. En iPhone, que suspende la app enseguida, eso puede no
  llegar a pasar nunca (no verificado en iPhone).
- El botón Actualizar pide la búsqueda (`reg.update()`) y recarga al instante,
  sin esperar a que el service worker nuevo se instale: recarga la vieja.

Salida de la línea base (antes del arreglo):
```
1. abierta con A publicada → A (vieja)
2. publicada B, se reabre la app → A (vieja)
3. se reabre otra vez → B (nueva)
5. botón Actualizar: antes A (vieja) → tras un toque A (vieja)
4. sin internet → B (nueva) | la app pinta: "RUTA Domingo 13 dic Actualizar v 13 dic,"
```

## Criterios
1. Paso 2 del script: tras publicar B, la PRIMERA reapertura carga **B**.
2. Paso 5: un toque a Actualizar en una app con A abierta carga **B**.
3. Paso 4: sin internet la app sigue abriendo y pinta la pantalla.
4. No se toca localStorage ni el formato de los datos.
5. `npx vitest run` en verde y `npm run build` sin errores.

## Límite conocido
El script corre en Chromium, no en Safari de iPhone. Lo que pase en el
teléfono queda SIN MEDIR hasta que Rey lo pruebe.
