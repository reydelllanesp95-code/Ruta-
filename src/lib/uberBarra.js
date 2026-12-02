// Qué día está marcado en la gráfica de Uber (la barra azul brillante).
// Lógica pura sobre los píxeles RGBA, para poder probarla sin navegador.
// Medido en capturas reales de iPhone: las 7 barras están centradas en
// 10.6 %, 23.7 %, … del ancho (13.1 % entre una y otra), en el 40 % de arriba.

const PRIMERA = 0.106;
const PASO = 0.131;

const azulMarcado = (r, g, b) => b > 200 && r < 110 && g > 100 && g < 190 && b - r > 130;

// data: RGBA (Uint8ClampedArray o similar). Devuelve 0 … 6, o null si no hay
// una barra azul clara (gráfica fuera de la foto, otro tipo de pantalla…).
export function columnaMarcada(data, width, height) {
  const alto = Math.floor(height * 0.4);
  const paso = Math.max(1, Math.round(width / 300));
  let n = 0;
  let sx = 0;
  let sxx = 0;
  for (let y = 0; y < alto; y += paso) {
    for (let x = 0; x < width; x += paso) {
      const i = (y * width + x) * 4;
      if (azulMarcado(data[i], data[i + 1], data[i + 2])) {
        n += 1;
        sx += x;
        sxx += x * x;
      }
    }
  }
  const muestras = Math.ceil(alto / paso) * Math.ceil(width / paso);
  if (n < muestras * 0.002) return null;
  const media = sx / n;
  const ancho = Math.sqrt(Math.max(0, sxx / n - media * media)) / width;
  // Una barra es estrecha; azul repartido por toda la foto no es una barra.
  if (ancho > 0.05) return null;
  const col = (media / width - PRIMERA) / PASO;
  const k = Math.round(col);
  return k >= 0 && k <= 6 && Math.abs(col - k) < 0.35 ? k : null;
}
