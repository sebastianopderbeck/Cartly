import assert from "node:assert/strict";
import { test } from "node:test";
import { armarAgregado, cantidadParaLista, clavePorPlu, limpiarNombre, pendientesPorPlu } from "../src/agregarOferta.js";

const oferta = (campos) => ({
  plu: "00000001",
  nombre: "Producto",
  imagen: null,
  pesable: false,
  categoriaId: "catv00001255",
  categoria: "Frescos",
  subcategoria: null,
  precio: 1,
  precioNormal: null,
  textoDescuento: null,
  tipos: [],
  ...campos,
});

const productos = {
  banana: { plu: "00000446", nombre: "Banana Cavendish X Kg", pesable: true, cantidad: 1.5 },
  "coca zero": { plu: "00179844", nombre: "Gaseosa Coca-Cola Zero 354 Ml", pesable: false },
  coca: { plu: "00179844", nombre: "Gaseosa Coca-Cola Zero 354 Ml", pesable: false },
  manteca: { plu: "00228676", nombre: "Manteca TONADITA 200g", pesable: false, cantidad: 2 },
  queso: { plu: "00099999", nombre: "Queso", pesable: true, cantidad: 1.3 },
  vino: { ignorar: true },
  "vino tinto": { ignorar: true, plu: "00000002" },
};

test("reemplaza las X seguidas de un número por ×", () => {
  assert.equal(limpiarNombre("Ajo Malla X 3 Uni"), "Ajo Malla × 3 Uni");
  assert.equal(limpiarNombre("Bolsas De Residuos ASURIN 45 X 60 Cm 30 U. Fuertes"), "Bolsas De Residuos ASURIN 45 × 60 Cm 30 U. Fuertes");
  assert.equal(limpiarNombre("Banana Cavendish X Kg"), "Banana Cavendish X Kg");
});

test("busca la primera clave no ignorada con ese PLU", () => {
  assert.equal(clavePorPlu(productos, "00179844"), "coca");
  assert.equal(clavePorPlu(productos, "00000002"), null);
  assert.equal(clavePorPlu(productos, "00012345"), null);
});

test("elige la cantidad: promo, después la de productos.json, después 1", () => {
  assert.equal(cantidadParaLista(oferta({ tipos: ["Llevando 6 (Hasta 50% DTO!!)"], textoDescuento: "50%Dto" }), {}), 6);
  assert.equal(cantidadParaLista(oferta({ textoDescuento: "70% 2da" }), {}), 2);
  assert.equal(cantidadParaLista(oferta({ plu: "00228676", textoDescuento: "25%Dto" }), productos), 2);
  assert.equal(cantidadParaLista(oferta({ plu: "00228676" }), {}), 1);
  assert.equal(cantidadParaLista(oferta({ pesable: true }), {}), 1);
  assert.equal(cantidadParaLista(oferta({ plu: "00099999", pesable: true }), productos), 1.25);
});

test("reusa la clave existente y no repite la cantidad por defecto", () => {
  assert.deepEqual(armarAgregado(oferta({ plu: "00000446", nombre: "Banana Cavendish X Kg", pesable: true }), productos), {
    clave: "banana",
    texto: "Banana",
    cantidad: 1.5,
    mapeo: null,
  });
  assert.deepEqual(armarAgregado(oferta({ plu: "00179844", textoDescuento: "6x4" }), productos), {
    clave: "coca",
    texto: "Coca x6",
    cantidad: 6,
    mapeo: null,
  });
});

test("con un producto nuevo arma la clave con el nombre de Coto", () => {
  const coca = oferta({ plu: "00470498", nombre: "Gaseosa Coca-Cola Sin Azúcar 220 Ml", textoDescuento: "8x6" });
  assert.deepEqual(armarAgregado(coca, productos), {
    clave: "gaseosa coca-cola sin azucar 220 ml",
    texto: "Gaseosa Coca-Cola Sin Azúcar 220 Ml x8",
    cantidad: 8,
    mapeo: { plu: "00470498", nombre: "Gaseosa Coca-Cola Sin Azúcar 220 Ml", pesable: false },
  });
  const ajo = oferta({ plu: "00036666", nombre: "Ajo Malla X 3 Uni", textoDescuento: "2x1" });
  assert.deepEqual(armarAgregado(ajo, {}), {
    clave: "ajo malla × 3 uni",
    texto: "Ajo Malla × 3 Uni x2",
    cantidad: 2,
    mapeo: { plu: "00036666", nombre: "Ajo Malla X 3 Uni", pesable: false },
  });
});

test("en pesables también suma la cantidad de la promo", () => {
  const nuevo = { queso: { ...productos.queso, cantidad: 1 } };
  assert.equal(armarAgregado(oferta({ plu: "00099999", pesable: true, textoDescuento: "2x1" }), nuevo).texto, "Queso x2");
  const conDecimales = { tomate: { plu: "00000684", nombre: "Tomate", pesable: true } };
  const agregado = armarAgregado(oferta({ plu: "00000684", pesable: true, tipos: ["Llevando 3 (Hasta 20% DTO!!)"] }), conDecimales);
  assert.equal(agregado.texto, "Tomate x3");
});

test("no arma un recordatorio que se leería con otra cantidad", () => {
  assert.throws(() => armarAgregado(oferta({ nombre: "3 Alfajores Triples" }), {}), /No puedo armar un recordatorio/);
});

test("reconoce los pendientes aunque estén escritos de otra forma", () => {
  const pendientes = [{ nombre: "- BANANA x2" }, { nombre: "coca zero" }, { nombre: "Algo raro" }];
  assert.deepEqual([...pendientesPorPlu(pendientes, productos)].sort(), ["00000446", "00179844"]);
});
