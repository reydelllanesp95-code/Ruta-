// Comprobación manual (no corre en CI): ¿la PWA instalada carga la versión
// nueva al reabrirse tras un despliegue, y sigue abriendo sin internet?
// Uso: node scripts/check-pwa-update.mjs   (necesita Playwright instalado)
// Construye dos versiones (A y B), sirve A como GitHub Pages (caché de 10 min
// con ETag), abre la app, publica B y "cierra y reabre" la app.
import { execSync } from "node:child_process";
import { createServer } from "node:http";
import { createHash } from "node:crypto";
import { readFileSync, existsSync, statSync, rmSync, cpSync, mkdtempSync } from "node:fs";
import { join, extname } from "node:path";
import { tmpdir } from "node:os";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");

const tmp = mkdtempSync(join(tmpdir(), "ruta-pwa-"));
const build = (dir) => execSync(`npx vite build --outDir ${dir} --emptyOutDir`, { stdio: "ignore" });
const A = join(tmp, "a"), B = join(tmp, "b"), SITE = join(tmp, "site");
build(A);
await new Promise((r) => setTimeout(r, 1100)); // otra hora de build → otro bundle
build(B);
const publicar = (dir) => { rmSync(SITE, { recursive: true, force: true }); cpSync(dir, join(SITE, "Ruta-"), { recursive: true }); };
const bundle = (dir) => readFileSync(join(dir, "index.html"), "utf8").match(/assets\/index-[\w-]+\.js/)[0];

const TIPOS = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".webmanifest": "application/manifest+json", ".png": "image/png", ".svg": "image/svg+xml", ".jpg": "image/jpeg" };
const server = createServer((req, res) => {
  let p = join(SITE, decodeURIComponent(req.url.split("?")[0]));
  if (existsSync(p) && statSync(p).isDirectory()) p = join(p, "index.html");
  if (!existsSync(p)) { res.writeHead(404); return res.end(); }
  const body = readFileSync(p);
  const etag = '"' + createHash("md5").update(body).digest("hex") + '"';
  const h = { "Cache-Control": "max-age=600", ETag: etag, "Content-Type": TIPOS[extname(p)] || "application/octet-stream" };
  if (req.headers["if-none-match"] === etag) { res.writeHead(304, h); return res.end(); }
  res.writeHead(200, h); res.end(body);
}).listen(0);
const url = `http://localhost:${server.address().port}/Ruta-/`;

const browser = await chromium.launch();
const ctx = await browser.newContext();
const abrir = async () => {
  const page = await ctx.newPage();
  await page.goto(url);
  await page.waitForFunction(() => navigator.serviceWorker.controller || null, null, { timeout: 15000 }).catch(() => {});
  const src = await page.evaluate(() => document.querySelector("script[type=module]")?.getAttribute("src") || "");
  return { page, src };
};
const vio = (src) => (src.includes(bundle(B)) ? "B (nueva)" : src.includes(bundle(A)) ? "A (vieja)" : `? ${src}`);

publicar(A);
let { page } = await abrir();
await page.waitForTimeout(2000);
await page.close();
const primera = await abrir(); // ya controlada por el service worker
console.log("1. abierta con A publicada →", vio(primera.src));
await primera.page.waitForTimeout(1000);
await primera.page.close();

publicar(B);
const reabre = await abrir();
console.log("2. publicada B, se reabre la app →", vio(reabre.src));
await reabre.page.waitForTimeout(4000);
await reabre.page.close();
const reabre2 = await abrir();
console.log("3. se reabre otra vez →", vio(reabre2.src));
await reabre2.page.close();

// Botón Actualizar en una app abierta con A cuando ya está publicada B: un
// teléfono distinto (contexto nuevo) que tenía A instalada.
publicar(A);
const ctx2 = await browser.newContext();
const p2 = await ctx2.newPage();
await p2.goto(url);
await p2.waitForFunction(() => navigator.serviceWorker.controller || null, null, { timeout: 15000 }).catch(() => {});
await p2.reload();
await p2.waitForTimeout(1000);
publicar(B);
const antes = await p2.evaluate(() => document.querySelector("script[type=module]")?.getAttribute("src") || "");
await Promise.all([
  p2.waitForEvent("load", { timeout: 30000 }),
  p2.getByRole("button", { name: "Buscar actualización y recargar" }).click(),
]);
const tras = await p2.evaluate(() => document.querySelector("script[type=module]")?.getAttribute("src") || "");
console.log("5. botón Actualizar: antes", vio(antes), "→ tras un toque", vio(tras));
await ctx2.close();
publicar(B);

// Sin internet: teléfono con B instalada (contexto nuevo) abre la app sin red.
const ctx3 = await browser.newContext();
for (let i = 0; i < 2; i++) {
  const p3 = await ctx3.newPage();
  await p3.goto(url);
  await p3.waitForFunction(() => navigator.serviceWorker.controller || null, null, { timeout: 15000 }).catch(() => {});
  await p3.waitForTimeout(1500);
  await p3.close();
}
await ctx3.setOffline(true);
const off = await (async () => {
  const page = await ctx3.newPage();
  await page.goto(url);
  await page.waitForTimeout(1500);
  return { page, src: await page.evaluate(() => document.querySelector("script[type=module]")?.getAttribute("src") || "") };
})();
const texto = await off.page.evaluate(() => document.body.innerText.slice(0, 40).replace(/\s+/g, " "));
console.log("4. sin internet →", vio(off.src), "| la app pinta:", JSON.stringify(texto));

await browser.close();
server.close();
rmSync(tmp, { recursive: true, force: true });
