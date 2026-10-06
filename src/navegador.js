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

export const conectarNavegador = ({ puerto }) => chromium.connectOverCDP(urlDepuracion(puerto));

export const paginaDeCoto = async (browser, url, { alFrente = true, navegar = true } = {}) => {
  const [contexto] = browser.contexts();
  const existente = contexto.pages().find((pagina) => pagina.url().includes("coto.com.ar"));
  const page = existente ?? (await contexto.newPage());
  if (alFrente) await page.bringToFront();
  if (navegar || !existente) await page.goto(url, { waitUntil: "domcontentloaded" });
  return page;
};

export const conectar = async (chrome, url) => paginaDeCoto(await conectarNavegador(chrome), url);
