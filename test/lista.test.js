import assert from "node:assert/strict";
import { test } from "node:test";
import { normalizar, parsearLinea, parsearLista } from "../src/lista.js";

test("normaliza acentos, mayúsculas y espacios", () => {
  assert.equal(normalizar("  Café   Molido "), "cafe molido");
});

test("toma la cantidad con x al final", () => {
  assert.deepEqual(parsearLinea("Yogur x4"), { original: "Yogur x4", nombre: "Yogur", clave: "yogur", cantidad: 4 });
});

test("acepta x con espacio y decimales con coma (kg en pesables)", () => {
  const item = parsearLinea("Banana x 1,5");
  assert.equal(item.cantidad, 1.5);
  assert.equal(item.clave, "banana");
});

test("toma la cantidad al principio", () => {
  const item = parsearLinea("2 Leche");
  assert.equal(item.cantidad, 2);
  assert.equal(item.clave, "leche");
});

test("no confunde el tamaño del producto con la cantidad", () => {
  assert.equal(parsearLinea("Coca Cola x 2,25 L").cantidad, null);
  assert.equal(parsearLinea("Queso x 500gr").cantidad, null);
  assert.equal(parsearLinea("Yerba Playadito 500 g").cantidad, null);
  assert.equal(parsearLinea("Banana Cavendish X Kg").cantidad, null);
});

test("sin cantidad devuelve null", () => {
  assert.equal(parsearLinea("Pan lactal").cantidad, null);
});

test("ignora líneas vacías, viñetas e ítems sin nombre", () => {
  const items = parsearLista("- Leche x2\n\n• Pan\r\n   \nx3\n");
  assert.deepEqual(
    items.map(({ clave, cantidad }) => [clave, cantidad]),
    [
      ["leche", 2],
      ["pan", null],
    ],
  );
});
