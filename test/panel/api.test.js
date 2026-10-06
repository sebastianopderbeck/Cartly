import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { test } from "node:test";
import { crearCorridas } from "../../panel/api/corridas.js";
import { crearApi } from "../../panel/api/index.js";
import { carpetaTemporal, levantar } from "./ayudas.js";

test("la API completa responde desde sus archivos y deja pasar lo que no es /api", async () => {
  const carpeta = await carpetaTemporal();
  const contexto = {
    archivoProductos: path.join(carpeta, "productos.json"),
    archivoAjustes: path.join(carpeta, "ajustes.json"),
    carpetaDatos: path.join(carpeta, "data"),
    corridas: crearCorridas({ raiz: carpeta, archivoLog: path.join(carpeta, "data", "ultima-corrida.log") }),
    coto: { buscar: async () => [], detalle: async () => null },
  };
  await writeFile(contexto.archivoProductos, JSON.stringify({ pan: { ignorar: true } }));
  const servidor = await levantar(crearApi(contexto));
  try {
    assert.deepEqual((await servidor.pedir("GET", "/api/productos")).datos, [{ clave: "pan", ignorar: true }]);
    assert.equal((await servidor.pedir("GET", "/api/ajustes")).datos.sucursal, "090");
    assert.equal((await servidor.pedir("GET", "/api/reporte")).datos, null);
    assert.equal((await servidor.pedir("GET", "/api/corridas/actual")).datos, null);
    assert.deepEqual((await servidor.pedir("GET", "/api/buscar?texto=leche")).datos, []);
    assert.equal((await fetch(`${servidor.base}/index.html`)).status, 418);
  } finally {
    await servidor.cerrar();
  }
});
