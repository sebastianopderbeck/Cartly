import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import {
  CATEGORIAS_SUPER,
  aOferta,
  cantidadDePromo,
  condicionDeOferta,
  etiquetaDeOferta,
  numeroDePrecio,
  resumirCategorias,
} from "../src/ofertas.js";

const { response } = JSON.parse(await readFile(new URL("./fixtures/coto-ofertas.json", import.meta.url), "utf8"));
const datosPorPlu = Object.fromEntries(response.results.map(({ data }) => [String(data.sku_plu).padStart(8, "0"), data]));
const ofertas = response.results.map(({ data }) => aOferta(data, "090"));
const oferta = (plu) => ofertas.find((candidata) => candidata.plu === plu);

test("normaliza una oferta de Coto", () => {
  assert.deepEqual(oferta("00228676"), {
    plu: "00228676",
    nombre: "Manteca TONADITA 200g",
    imagen: "https://static.cotodigital3.com.ar/sitios/fotos/medium/00228600/00228676.jpg",
    pesable: false,
    categoriaId: "catv00001255",
    categoria: "Frescos",
    subcategoria: "Lácteos",
    precio: 3298.81,
    precioNormal: 4399,
    textoDescuento: "25%Dto",
    tipos: ["Hasta 30% DTO!!"],
  });
});

test("pesable, sin texto de descuento y con precio normal vacío", () => {
  assert.equal(oferta("00000446").pesable, true);
  assert.equal(oferta("00000446").textoDescuento, null);
  assert.equal(oferta("00000446").precio, 1999);
  assert.equal(oferta("00000446").precioNormal, 3999);
  assert.equal(oferta("00494849").precioNormal, null);
});

test("sin discounts usa el precio de la sucursal y sin subcategoría queda en null", () => {
  const manteca = datosPorPlu["00228676"];
  const sinDescuento = aOferta({ ...manteca, discounts: [] }, "090");
  assert.equal(sinDescuento.precio, 4399);
  assert.equal(sinDescuento.precioNormal, null);
  assert.equal(sinDescuento.textoDescuento, null);
  const soloRaiz = aOferta({ ...manteca, groups: manteca.groups.filter(({ path }) => path === "/categoria") }, "090");
  assert.equal(soloRaiz.subcategoria, null);
  assert.equal(soloRaiz.categoria, "Frescos");
});

test("con la categoría pedida la usa como raíz y toma la subcategoría que cuelga de ella", () => {
  const manteca = datosPorPlu["00228676"];
  const categoria = (id) => CATEGORIAS_SUPER.find((candidata) => candidata.id === id);
  const raiz = ({ categoriaId, categoria: nombre, subcategoria }) => [categoriaId, nombre, subcategoria];
  const otraRaizPrimero = [{ path: "/categoria", group_id: "catv00009999", display_name: "Hogar" }, ...manteca.groups];
  assert.deepEqual(raiz(aOferta({ ...manteca, groups: otraRaizPrimero }, "090", categoria("catv00001255"))), [
    "catv00001255",
    "Frescos",
    "Lácteos",
  ]);
  assert.deepEqual(raiz(aOferta({ ...manteca, groups: undefined }, "090", categoria("catv00001254"))), [
    "catv00001254",
    "Almacén",
    null,
  ]);
  assert.deepEqual(raiz(aOferta({ ...manteca, groups: otraRaizPrimero }, "090")), ["catv00009999", "Hogar", null]);
});

test("descarta un precio normal que no es mayor que el de oferta", () => {
  const manteca = datosPorPlu["00228676"];
  const discounts = [{ ...manteca.discounts[0], regularPriceText: "Precio Contado: $3000" }];
  assert.equal(aOferta({ ...manteca, discounts }, "090").precioNormal, null);
});

test("lee los precios como los escribe Coto", () => {
  assert.equal(numeroDePrecio("$2299.00"), 2299);
  assert.equal(numeroDePrecio("Precio Contado: $4299.99"), 4299.99);
  assert.equal(numeroDePrecio("Precio Contado:"), null);
  assert.equal(numeroDePrecio(null), null);
});

test("calcula la cantidad que pide la promo", () => {
  const cantidades = Object.fromEntries(ofertas.map((candidata) => [candidata.plu, cantidadDePromo(candidata)]));
  assert.deepEqual(cantidades, {
    "00000446": null,
    "00228676": null,
    "00224956": 2,
    "00532829": 3,
    "00470498": 8,
    "00179844": 6,
    "00562326": 2,
    "00017309": 6,
    "00612393": 2,
    "00568924": 2,
    "00231383": null,
    "00478989": null,
    "00494849": null,
  });
});

test("arma la etiqueta del descuento", () => {
  const etiquetas = Object.fromEntries(ofertas.map((candidata) => [candidata.plu, etiquetaDeOferta(candidata)]));
  assert.equal(etiquetas["00228676"], "25% DTO");
  assert.equal(etiquetas["00478989"], "15% DTO");
  assert.equal(etiquetas["00224956"], "2X1");
  assert.equal(etiquetas["00470498"], "8X6");
  assert.equal(etiquetas["00612393"], "2da al 70%");
  assert.equal(etiquetas["00568924"], "2da al 50%");
  assert.equal(etiquetas["00000446"], "−50%");
  assert.equal(etiquetas["00494849"], "Oferta");
  assert.equal(etiquetaDeOferta({ textoDescuento: "Precio especial", precio: 1, precioNormal: 2 }), "Precio especial");
});

test("arma la condición de la oferta", () => {
  assert.equal(condicionDeOferta(oferta("00470498")), "c/u llevando 8");
  assert.equal(condicionDeOferta(oferta("00562326")), "c/u llevando 2");
  assert.equal(condicionDeOferta(oferta("00231383")), "Exclusivas");
  assert.equal(condicionDeOferta(oferta("00478989")), "Miembros Comunidad");
  assert.equal(condicionDeOferta(oferta("00228676")), null);
});

test("resume categorías y subcategorías de mayor a menor", () => {
  const categorias = resumirCategorias(ofertas);
  assert.deepEqual(
    categorias.map(({ nombre, cantidad }) => [nombre, cantidad]),
    [["Frescos", 8], ["Bebidas", 3], ["Congelados", 1], ["Perfumería", 1]],
  );
  assert.equal(categorias[0].id, "catv00001255");
  assert.deepEqual(categorias[0].subcategorias, [
    { nombre: "Lácteos", cantidad: 5 },
    { nombre: "Comidas Elaboradas", cantidad: 1 },
    { nombre: "Frutas y Verduras", cantidad: 1 },
    { nombre: "Quesos", cantidad: 1 },
  ]);
});
