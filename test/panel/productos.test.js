import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { after, before, beforeEach, test } from "node:test";
import { ErrorApi } from "../../panel/api/http.js";
import { rutasDeProductos } from "../../panel/api/productos.js";
import { carpetaTemporal, levantarRutas } from "./ayudas.js";

const corridas = {
  ocupada: false,
  asegurarLibre() {
    if (this.ocupada) throw new ErrorApi(409, "Hay una corrida en curso");
  },
};

let archivoProductos;
let servidor;

before(async () => {
  archivoProductos = path.join(await carpetaTemporal(), "productos.json");
  servidor = await levantarRutas(rutasDeProductos({ archivoProductos, corridas }));
});

after(() => servidor.cerrar());

beforeEach(async () => {
  corridas.ocupada = false;
  await writeFile(
    archivoProductos,
    JSON.stringify({
      leche: { plu: "00251876", nombre: "Leche 1l", pesable: false, cantidad: 2, revisar: true },
      vino: { ignorar: true },
      pan: { nombre: "Pan sin PLU" },
    }),
  );
});

const leerArchivo = async () => JSON.parse(await readFile(archivoProductos, "utf8"));

test("lista ordenado por clave, con ignorados y los que no tienen PLU para revisar", async () => {
  const { status, datos } = await servidor.pedir("GET", "/api/productos");
  assert.equal(status, 200);
  assert.deepEqual(datos, [
    { clave: "leche", plu: "00251876", nombre: "Leche 1l", pesable: false, cantidad: 2, revisar: true },
    { clave: "pan", plu: "", nombre: "Pan sin PLU", pesable: false, revisar: true },
    { clave: "vino", ignorar: true },
  ]);
});

test("guarda normalizando la clave y completando el PLU", async () => {
  const { status, datos } = await servidor.pedir("PUT", `/api/productos/${encodeURIComponent("Azúcar Común")}`, {
    plu: "614276",
    nombre: " Azúcar 1kg ",
    pesable: false,
    cantidad: 2,
  });
  assert.equal(status, 200);
  assert.deepEqual(datos, { clave: "azucar comun", plu: "00614276", nombre: "Azúcar 1kg", pesable: false, cantidad: 2 });
  assert.deepEqual((await leerArchivo())["azucar comun"], {
    plu: "00614276",
    nombre: "Azúcar 1kg",
    pesable: false,
    cantidad: 2,
  });
});

test("reemplazar sin revisar lo da por revisado", async () => {
  await servidor.pedir("PUT", "/api/productos/leche", { plu: "00251876", nombre: "Leche 1l", pesable: false, cantidad: 2 });
  assert.deepEqual((await leerArchivo()).leche, { plu: "00251876", nombre: "Leche 1l", pesable: false, cantidad: 2 });
});

test("ignorar guarda solo ignorar", async () => {
  await servidor.pedir("PUT", "/api/productos/leche", { ignorar: true, plu: "1" });
  assert.deepEqual((await leerArchivo()).leche, { ignorar: true });
});

test("rechaza datos inválidos con el detalle por campo", async () => {
  const { status, datos } = await servidor.pedir("PUT", "/api/productos/leche", {
    plu: "123456789",
    nombre: "",
    pesable: "no",
    cantidad: 0,
  });
  assert.equal(status, 400);
  assert.deepEqual(Object.keys(datos.campos).sort(), ["cantidad", "nombre", "pesable", "plu"]);
  assert.equal((await servidor.pedir("PUT", `/api/productos/${encodeURIComponent(" ")}`, { ignorar: true })).status, 400);
});

test("borra un mapeo y avisa si no existe", async () => {
  assert.equal((await servidor.pedir("DELETE", "/api/productos/vino")).status, 200);
  assert.equal((await leerArchivo()).vino, undefined);
  assert.equal((await servidor.pedir("DELETE", "/api/productos/vino")).status, 404);
  assert.equal((await servidor.pedir("DELETE", "/api/productos/constructor")).status, 404);
});

test("dos ediciones simultáneas guardan las dos", async () => {
  const guardar = (clave, plu) => servidor.pedir("PUT", `/api/productos/${clave}`, { plu, nombre: clave, pesable: false });
  const respuestas = await Promise.all([guardar("arroz", "1"), guardar("fideos", "2")]);
  assert.deepEqual(respuestas.map(({ status }) => status), [200, 200]);
  const productos = await leerArchivo();
  assert.equal(productos.arroz.plu, "00000001");
  assert.equal(productos.fideos.plu, "00000002");
});

test("no deja editar mientras corre sugerir o start, pero sí listar", async () => {
  corridas.ocupada = true;
  assert.equal((await servidor.pedir("PUT", "/api/productos/leche", { ignorar: true })).status, 409);
  assert.equal((await servidor.pedir("DELETE", "/api/productos/leche")).status, 409);
  assert.equal((await servidor.pedir("GET", "/api/productos")).status, 200);
});
