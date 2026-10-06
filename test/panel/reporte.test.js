import assert from "node:assert/strict";
import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { after, before, test } from "node:test";
import { rutasDeReporte } from "../../panel/api/reporte.js";
import { carpetaTemporal, levantarRutas } from "./ayudas.js";

let carpetaDatos;
let servidor;

before(async () => {
  carpetaDatos = path.join(await carpetaTemporal(), "data");
  servidor = await levantarRutas(rutasDeReporte({ carpetaDatos }));
});

after(() => servidor.cerrar());

test("sin reporte devuelve null", async () => {
  await rm(carpetaDatos, { recursive: true, force: true });
  assert.deepEqual(await servidor.pedir("GET", "/api/reporte"), { status: 200, datos: null });
});

test("agrega un id estable por resultado aunque la clave se repita", async () => {
  await mkdir(carpetaDatos, { recursive: true });
  await writeFile(
    path.join(carpetaDatos, "ultimo-reporte.json"),
    JSON.stringify({
      fecha: "2026-10-05T16:23:53.476Z",
      resumen: "2 productos en el carrito",
      total: 100,
      resultados: [
        { clave: "santa julia", original: "Santa Julia", estado: "mapeado" },
        { clave: "pan", original: "Pan", estado: "mapeado" },
        { clave: "santa julia", original: "Santa Julia", estado: "mapeado" },
      ],
    }),
  );
  const { datos } = await servidor.pedir("GET", "/api/reporte");
  assert.equal(datos.simulado, false);
  assert.deepEqual(
    datos.resultados.map(({ id }) => id),
    ["santa julia#1", "pan#1", "santa julia#2"],
  );
});
