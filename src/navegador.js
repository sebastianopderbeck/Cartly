// Abre un Chrome con un perfil propio y puerto de depuración, y se conecta con Playwright.
// Chrome queda abierto aunque el script termine, así el lunes encontrás la ventana con el carrito.
import { spawn } from "node:child_process";
import { chromium } from "playwright-core";
import { esperarHasta } from "./util.js";

const urlDepuracion = (puerto) => `http://127.0.0.1:${puerto}`;

const estaAbierto = (puerto) =>
  fetch(`${urlDepuracion(puerto)}/json/version`)
    .then((respuesta) => respuesta.ok)
    .catch(() => false);

export const abrirChrome = async ({ app, perfil, puerto }, url) => {
  if (await estaAbierto(puerto)) return;
  const argumentos = [
    `--user-data-dir=${perfil}`,
    `--remote-debugging-port=${puerto}`,
    "--no-first-run",
    "--no-default-browser-check",
    url,
  ];
  spawn("open", ["-na", app, "--args", ...argumentos], { detached: true, stdio: "ignore" }).unref();
  if (!(await esperarHasta(() => estaAbierto(puerto), { intentos: 40, intervaloMs: 500 }))) {
    throw new Error(`Chrome no abrió el puerto ${puerto}. ¿Está instalado "${app}"?`);
  }
};

export const conectar = async ({ puerto }, url) => {
  const browser = await chromium.connectOverCDP(urlDepuracion(puerto));
  const [contexto] = browser.contexts();
  const page = contexto.pages().find((pagina) => pagina.url().includes("coto.com.ar")) ?? (await contexto.newPage());
  await page.bringToFront();
  await page.goto(url, { waitUntil: "domcontentloaded" });
  return page;
};
