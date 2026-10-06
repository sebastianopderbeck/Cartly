import assert from "node:assert/strict";
import { test } from "node:test";
import { extraerPlu } from "../../panel/api/plu.js";

test("acepta PLU cortos y completos", () => {
  assert.equal(extraerPlu("566998"), "00566998");
  assert.equal(extraerPlu(" 00566998 "), "00566998");
});

test("saca el PLU de un link de producto de Coto", () => {
  assert.equal(
    extraerPlu("https://www.coto.com.ar/productos/shampoo-elvive-hialuronico-pure-400ml-/_/R-00566998-00566998-200"),
    "00566998",
  );
  assert.equal(extraerPlu("https://www.coto.com.ar/productos/x/_/R-00251876-00251876-200?origen=app"), "00251876");
});

test("devuelve null si no reconoce el texto", () => {
  assert.equal(extraerPlu("leche"), null);
  assert.equal(extraerPlu("123456789"), null);
  assert.equal(extraerPlu(""), null);
  assert.equal(extraerPlu("https://www.coto.com.ar/productos/categorias/catalogo-almacen/catv00003596"), null);
});
