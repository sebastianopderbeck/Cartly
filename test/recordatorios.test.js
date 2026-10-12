import assert from "node:assert/strict";
import { test } from "node:test";
import { elegirParaTildar } from "../src/recordatorios.js";

test("tilda solo los recordatorios que quedaron cargados en el carrito", () => {
  const pendientes = [
    { id: "1", nombre: "Leche x2" },
    { id: "2", nombre: "Vino" },
    { id: "3", nombre: "Cosa rara" },
    { id: "4", nombre: "Pan" },
    { id: "5", nombre: "Yerba" },
  ];
  const resultados = [
    { estado: "mapeado", original: "Leche x2" },
    { estado: "ignorado", original: "Vino" },
    { estado: "noEncontrado", original: "Cosa rara" },
    { estado: "nuevo", original: "Pan" },
    { estado: "error", original: "Yerba" },
  ];
  assert.deepEqual(elegirParaTildar(pendientes, resultados), ["1", "4"]);
});

test("compara el nombre como la lista, sin viñetas ni espacios en los bordes, y tilda los repetidos", () => {
  const pendientes = [
    { id: "1", nombre: "- Leche x2 " },
    { id: "2", nombre: "Leche x2" },
    { id: "3", nombre: "Leche" },
  ];
  assert.deepEqual(elegirParaTildar(pendientes, [{ estado: "mapeado", original: "Leche x2" }]), ["1", "2"]);
});

test("no tilda nada si no hay pendientes que coincidan", () => {
  assert.deepEqual(elegirParaTildar([], [{ estado: "mapeado", original: "Leche" }]), []);
  assert.deepEqual(elegirParaTildar([{ id: "1", nombre: "Pan" }], [{ estado: "mapeado", original: "Leche" }]), []);
});
