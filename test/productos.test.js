import assert from "node:assert/strict";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import {
  agregarNuevos,
  agruparPorPlu,
  ajustarCantidad,
  cargarProductos,
  conProductoNuevo,
  elegirResultado,
  modificarProductos,
  resolverItem,
} from "../src/productos.js";
import { parsearLinea } from "../src/lista.js";

const productos = {
  leche: { plu: "00251876", nombre: "Leche La Serenisima 1l", cantidad: 2 },
  banana: { plu: "00000446", nombre: "Banana Cavendish X Kg", pesable: true },
  "vino tinto": { ignorar: true },
};

test("ajusta los pesables a saltos de 250 g y los demás a unidades", () => {
  assert.equal(ajustarCantidad(1.1, true), 1);
  assert.equal(ajustarCantidad(1.4, true), 1.5);
  assert.equal(ajustarCantidad(0.1, true), 0.25);
  assert.equal(ajustarCantidad(2.4), 2);
  assert.equal(ajustarCantidad(0), 1);
});

test("usa la cantidad de la lista y si no hay, la de productos.json", () => {
  assert.equal(resolverItem(productos)(parsearLinea("Leche x3")).cantidad, 3);
  assert.equal(resolverItem(productos)(parsearLinea("Leche")).cantidad, 2);
  assert.equal(resolverItem(productos)(parsearLinea("Banana x 1,3")).cantidad, 1.25);
});

test("marca ignorados y sin mapeo", () => {
  assert.equal(resolverItem(productos)(parsearLinea("Vino tinto")).estado, "ignorado");
  assert.equal(resolverItem(productos)(parsearLinea("Pan lactal")).estado, "sinMapeo");
});

test("elige el resultado que más coincide con lo escrito", () => {
  const resultados = [
    { plu: "1", nombre: "Yerba Mate 4 Flex Mañanita Paq 1 Kgm" },
    { plu: "2", nombre: "Yerba Mate Suave PLAYADITO 500 Gr" },
  ];
  assert.equal(elegirResultado("yerba playadito", resultados).plu, "2");
  assert.equal(elegirResultado("yerba", resultados).plu, "1");
  assert.equal(elegirResultado("algo", []), null);
});

test("un producto nuevo queda marcado para revisar", () => {
  const item = conProductoNuevo(parsearLinea("Pan lactal"), { plu: "9", nombre: "Pan Lactal Bimbo", pesable: false });
  assert.equal(item.estado, "nuevo");
  assert.equal(item.producto.revisar, true);
  assert.equal(conProductoNuevo(parsearLinea("Nada"), null).estado, "noEncontrado");
});

test("agrupa por producto sumando cantidades", () => {
  const items = [parsearLinea("Leche x1"), parsearLinea("2 leche"), parsearLinea("Pan")].map(resolverItem(productos));
  assert.deepEqual(agruparPorPlu(items), [{ plu: "00251876", cantidad: 3 }]);
});

test("agrega los nuevos sin pisar lo que ya había", () => {
  const nuevo = conProductoNuevo(parsearLinea("Pan"), { plu: "9", nombre: "Pan Lactal", pesable: false });
  const repetido = conProductoNuevo(parsearLinea("Leche"), { plu: "8", nombre: "Otra leche", pesable: false });
  const resultado = agregarNuevos(productos, [nuevo, repetido]);
  assert.equal(resultado.pan.plu, "9");
  assert.equal(resultado.leche.plu, "00251876");
  assert.equal(productos.pan, undefined);
});

test("un productos.json roto da un error que nombra el archivo", async () => {
  const carpeta = await mkdtemp(path.join(os.tmpdir(), "coto-productos-"));
  const archivo = path.join(carpeta, "productos.json");
  await writeFile(archivo, "{ leche: ");
  await assert.rejects(cargarProductos(archivo), /productos\.json no es un JSON válido/);
  assert.deepEqual(await cargarProductos(path.join(carpeta, "no-existe.json")), {});
});

test("modifica productos.json de a un cambio por vez, sin perder los simultáneos aunque uno falle", async () => {
  const archivo = path.join(await mkdtemp(path.join(os.tmpdir(), "coto-productos-")), "productos.json");
  await writeFile(archivo, JSON.stringify({ leche: productos.leche }));
  const [conPan, , conArroz] = await Promise.allSettled([
    modificarProductos(archivo, (actuales) => ({ ...actuales, pan: { plu: "00000001", nombre: "Pan" } })),
    modificarProductos(archivo, () => {
      throw new Error("no se pudo");
    }),
    modificarProductos(archivo, (actuales) => ({ ...actuales, arroz: { plu: "00000002", nombre: "Arroz" } })),
  ]);
  assert.equal(conPan.status, "fulfilled");
  assert.equal(conArroz.status, "fulfilled");
  assert.deepEqual(Object.keys(JSON.parse(await readFile(archivo, "utf8"))), ["arroz", "leche", "pan"]);
});
