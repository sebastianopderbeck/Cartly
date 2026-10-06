import assert from "node:assert/strict";
import { test } from "node:test";
import { armarReporte } from "../src/reporte.js";

test("arma el resumen y el total del carrito", () => {
  const resultados = [
    { estado: "mapeado", original: "Leche x2", producto: { nombre: "Leche" }, cantidad: 2 },
    { estado: "nuevo", original: "Pan", producto: { nombre: "Pan Lactal" }, cantidad: 1 },
    { estado: "noEncontrado", original: "Cosa rara" },
  ];
  const reporte = armarReporte(resultados, [{ total: 5830 }, { total: 2000 }]);
  assert.equal(reporte.resumen, "2 productos en el carrito, 1 nuevo para revisar, 1 no encontrado");
  assert.equal(reporte.total, 7830);
  assert.match(reporte.texto, /NO ENCONTRADO\s+Cosa rara/);
});

test("guarda si fue una simulación", () => {
  assert.equal(armarReporte([], [], { simulado: true }).simulado, true);
  assert.equal(armarReporte([]).simulado, false);
});
