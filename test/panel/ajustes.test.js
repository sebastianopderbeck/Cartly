import assert from "node:assert/strict";
import { readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { after, before, beforeEach, test } from "node:test";
import { rutasDeAjustes } from "../../panel/api/ajustes.js";
import { AJUSTES_POR_DEFECTO } from "../../src/ajustes.js";
import { carpetaTemporal, levantarRutas } from "./ayudas.js";

let archivoAjustes;
let servidor;

before(async () => {
  archivoAjustes = path.join(await carpetaTemporal(), "ajustes.json");
  servidor = await levantarRutas(rutasDeAjustes({ archivoAjustes }));
});

after(() => servidor.cerrar());

beforeEach(() => rm(archivoAjustes, { force: true }));

test("sin archivo devuelve los valores por defecto", async () => {
  assert.deepEqual(await servidor.pedir("GET", "/api/ajustes"), { status: 200, datos: AJUSTES_POR_DEFECTO });
});

test("guarda ajustes válidos y los devuelve completos", async () => {
  const nuevos = { ...AJUSTES_POR_DEFECTO, sucursal: "200", puertoChrome: 9444 };
  assert.deepEqual(await servidor.pedir("PUT", "/api/ajustes", nuevos), { status: 200, datos: nuevos });
  assert.deepEqual(JSON.parse(await readFile(archivoAjustes, "utf8")), nuevos);
  assert.deepEqual((await servidor.pedir("GET", "/api/ajustes")).datos, nuevos);
});

test("rechaza ajustes inválidos sin tocar el archivo", async () => {
  const { status, datos } = await servidor.pedir("PUT", "/api/ajustes", { ...AJUSTES_POR_DEFECTO, sucursal: "9" });
  assert.equal(status, 400);
  assert.equal(datos.campos.sucursal, "Tienen que ser 3 dígitos, por ejemplo 090");
  await assert.rejects(readFile(archivoAjustes, "utf8"), { code: "ENOENT" });
});

test("un ajustes.json roto se informa con el nombre del archivo", async () => {
  await writeFile(archivoAjustes, "{ roto");
  const { status, datos } = await servidor.pedir("GET", "/api/ajustes");
  assert.equal(status, 500);
  assert.match(datos.error, /ajustes\.json no es un JSON válido/);
});
