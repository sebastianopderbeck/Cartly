import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import { crearCorridas, rutasDeCorridas } from "../../panel/api/corridas.js";
import { esperarHasta } from "../../src/util.js";
import { carpetaTemporal, levantarRutas } from "./ayudas.js";

const LARGA = ["-e", "setInterval(() => {}, 1000)"];

const nuevasCorridas = async (comandos) => {
  const archivoLog = path.join(await carpetaTemporal(), "data", "ultima-corrida.log");
  return { corridas: crearCorridas({ raiz: process.cwd(), archivoLog, comandos }), archivoLog };
};

const esperarFin = (corridas) =>
  new Promise((resolver) => {
    const desuscribir = corridas.suscribir((evento, datos) => {
      if (evento !== "fin") return;
      desuscribir();
      resolver(datos);
    });
  });

const leerPrimerEvento = async (base) => {
  const controlador = new AbortController();
  const respuesta = await fetch(`${base}/api/corridas/eventos`, { signal: controlador.signal });
  const lector = respuesta.body.pipeThrough(new TextDecoderStream()).getReader();
  let texto = "";
  while (!texto.includes("\n\n")) texto += (await lector.read()).value;
  controlador.abort();
  const [lineaEvento, lineaDatos] = texto.split("\n");
  return { evento: lineaEvento.replace("event: ", ""), datos: JSON.parse(lineaDatos.replace("data: ", "")) };
};

test("junta stdout y stderr por línea, también las que llegan partidas, y las anota en el log", async () => {
  const { corridas, archivoLog } = await nuevasCorridas({
    sugerir: [
      "-e",
      "process.stdout.write('uno\\ndo'); setTimeout(() => { process.stdout.write('s\\n'); console.error('tres'); process.stdout.write('cuatro'); }, 50)",
    ],
  });
  const fin = esperarFin(corridas);
  corridas.iniciar("sugerir");
  assert.equal((await fin).estado, "ok");
  const { lineas, codigo } = corridas.actual();
  assert.equal(codigo, 0);
  assert.deepEqual(lineas.map(({ texto }) => texto).sort(), ["cuatro", "dos", "tres", "uno"]);
  assert.deepEqual(
    lineas.map(({ n }) => n),
    [1, 2, 3, 4],
  );
  assert.deepEqual((await readFile(archivoLog, "utf8")).split("\n").filter(Boolean).sort(), ["cuatro", "dos", "tres", "uno"]);
});

test("termina en error con el código de salida", async () => {
  const { corridas } = await nuevasCorridas({ start: ["-e", "process.exit(3)"] });
  const fin = esperarFin(corridas);
  corridas.iniciar("start");
  assert.deepEqual(await fin, { estado: "error", codigo: 3, fin: corridas.actual().fin });
});

test("una sola corrida a la vez, aunque se pidan dos juntas", async () => {
  const { corridas } = await nuevasCorridas({ sugerir: LARGA });
  corridas.iniciar("sugerir");
  assert.throws(() => corridas.iniciar("sugerir"), { status: 409 });
  const fin = esperarFin(corridas);
  corridas.cancelar();
  assert.equal((await fin).estado, "cancelada");
});

test("bloquea la edición solo mientras corre sugerir o start", async () => {
  const { corridas } = await nuevasCorridas({ sugerir: LARGA, login: LARGA });
  corridas.iniciar("login");
  assert.doesNotThrow(() => corridas.asegurarLibre());
  let fin = esperarFin(corridas);
  corridas.cancelar();
  await fin;
  corridas.iniciar("sugerir");
  assert.throws(() => corridas.asegurarLibre(), { status: 409 });
  fin = esperarFin(corridas);
  corridas.cancelar();
  await fin;
  assert.doesNotThrow(() => corridas.asegurarLibre());
});

test("guarda como mucho 2000 líneas", async () => {
  const { corridas } = await nuevasCorridas({ sugerir: ["-e", "for (let i = 1; i <= 2005; i++) console.log(i)"] });
  const fin = esperarFin(corridas);
  corridas.iniciar("sugerir");
  await fin;
  const { lineas } = corridas.actual();
  assert.equal(lineas.length, 2000);
  assert.deepEqual(lineas[0], { n: 6, texto: "6" });
  assert.deepEqual(lineas.at(-1), { n: 2005, texto: "2005" });
});

test("rechaza tipos desconocidos y cancelar sin corrida", async () => {
  const { corridas } = await nuevasCorridas({ sugerir: LARGA });
  assert.throws(() => corridas.iniciar("borrar"), { status: 400 });
  assert.throws(() => corridas.iniciar("constructor"), { status: 400 });
  assert.throws(() => corridas.cancelar(), { status: 404 });
  assert.equal(corridas.actual(), null);
});

test("los eventos arrancan con la corrida completa, así una recarga no pierde ni duplica el log", async () => {
  const { corridas } = await nuevasCorridas({
    sugerir: ["-e", "console.log('antes'); setTimeout(() => console.log('despues'), 300)"],
  });
  const servidor = await levantarRutas(rutasDeCorridas({ corridas }));
  try {
    const { status, datos } = await servidor.pedir("POST", "/api/corridas", { tipo: "sugerir" });
    assert.equal(status, 202);
    assert.equal(datos.estado, "corriendo");
    assert.ok(await esperarHasta(() => corridas.actual().lineas.length === 1, { intentos: 40, intervaloMs: 25 }));
    const fin = esperarFin(corridas);
    const primero = await leerPrimerEvento(servidor.base);
    assert.equal(primero.evento, "inicio");
    assert.deepEqual(primero.datos.lineas, [{ n: 1, texto: "antes" }]);
    await fin;
    assert.equal((await servidor.pedir("GET", "/api/corridas/actual")).datos.lineas.length, 2);
  } finally {
    await servidor.cerrar();
  }
});

test("no lanza sugerir ni start mientras se revisan ofertas, login sí", async () => {
  const archivoLog = path.join(await carpetaTemporal(), "data", "ultima-corrida.log");
  const ocupado = { motivo: () => "Hay una revisión de ofertas en curso" };
  const comandos = { sugerir: LARGA, start: LARGA, login: ["-e", ""] };
  const corridas = crearCorridas({ raiz: process.cwd(), archivoLog, comandos, ocupado });
  assert.throws(() => corridas.iniciar("sugerir"), { status: 409, message: "Hay una revisión de ofertas en curso" });
  assert.throws(() => corridas.iniciar("start"), { status: 409 });
  assert.equal(corridas.iniciar("login").estado, "corriendo");
  await esperarFin(corridas);
});
