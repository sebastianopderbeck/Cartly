import assert from "node:assert/strict";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { AJUSTES_POR_DEFECTO, guardarAjustes, leerAjustes, validarAjustes } from "../src/ajustes.js";

const archivoTemporal = async () => path.join(await mkdtemp(path.join(os.tmpdir(), "coto-ajustes-")), "ajustes.json");

test("sin archivo usa los valores por defecto", async () => {
  assert.deepEqual(await leerAjustes(await archivoTemporal()), AJUSTES_POR_DEFECTO);
});

test("combina lo guardado con los valores por defecto e ignora campos desconocidos", async () => {
  const archivo = await archivoTemporal();
  await writeFile(archivo, JSON.stringify({ sucursal: "123", guardarNuevos: false, otraCosa: 1 }));
  assert.deepEqual(await leerAjustes(archivo), { ...AJUSTES_POR_DEFECTO, sucursal: "123", guardarNuevos: false });
});

test("un JSON roto da un error que nombra el archivo", async () => {
  const archivo = await archivoTemporal();
  await writeFile(archivo, "{ sucursal: ");
  await assert.rejects(leerAjustes(archivo), /ajustes\.json no es un JSON válido/);
});

test("valida cada campo", () => {
  assert.deepEqual(validarAjustes(AJUSTES_POR_DEFECTO), {});
  const errores = validarAjustes({
    listaRecordatorios: " ",
    sucursal: "90",
    appChrome: "",
    puertoChrome: 80,
    esperaLoginMinutos: 0,
    guardarNuevos: "si",
    pausaEntreProductosMs: -1,
    claveBusqueda: "",
  });
  assert.deepEqual(Object.keys(errores).sort(), [
    "appChrome",
    "claveBusqueda",
    "esperaLoginMinutos",
    "guardarNuevos",
    "listaRecordatorios",
    "pausaEntreProductosMs",
    "puertoChrome",
    "sucursal",
  ]);
  assert.deepEqual(validarAjustes({ ...AJUSTES_POR_DEFECTO, pausaEntreProductosMs: 0, claveBusqueda: "key_abc" }), {});
  assert.equal(
    validarAjustes({ ...AJUSTES_POR_DEFECTO, puertoChrome: 9333.5 }).puertoChrome,
    "Tiene que ser un número entre 1024 y 65535",
  );
});

test("guarda solo los campos conocidos, con formato prolijo", async () => {
  const archivo = await archivoTemporal();
  await guardarAjustes(archivo, { ...AJUSTES_POR_DEFECTO, sucursal: "200", intruso: true });
  assert.equal(
    await readFile(archivo, "utf8"),
    `${JSON.stringify({ ...AJUSTES_POR_DEFECTO, sucursal: "200" }, null, 2)}\n`,
  );
});
