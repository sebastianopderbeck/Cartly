import { describe, expect, it } from "vitest";
import { TUYO, contarTuyas, marcarEnLista, ofertasVisibles, ordenarTuyas } from "./ofertas";
import type { Oferta, ResultadoOfertas } from "./tipos";

const oferta = (campos: Partial<Oferta>): Oferta => ({
  plu: "00000001",
  nombre: "Producto",
  imagen: null,
  pesable: false,
  categoriaId: "catv00001255",
  categoria: "Frescos",
  subcategoria: "Lácteos",
  precio: 1,
  precioNormal: null,
  etiqueta: "Oferta",
  condicion: null,
  cantidadSugerida: 1,
  enProductos: false,
  vecesComprado: 0,
  enLista: false,
  ...campos,
});

const ofertas = [
  oferta({ plu: "1", nombre: "Yogur Griego", subcategoria: "Lácteos" }),
  oferta({ plu: "2", nombre: "Banana", subcategoria: "Frutas y Verduras", vecesComprado: 11, enProductos: true }),
  oferta({ plu: "3", nombre: "Tomate", subcategoria: "Frutas y Verduras", vecesComprado: 14 }),
  oferta({ plu: "4", nombre: "Manteca", subcategoria: "Lácteos", enProductos: true }),
  oferta({ plu: "5", nombre: "Coca Zero", categoriaId: "catv00001256", categoria: "Bebidas", subcategoria: null, vecesComprado: 11 }),
  oferta({ plu: "6", nombre: "Azúcar", categoriaId: "catv00001254", categoria: "Almacén", subcategoria: null }),
];
const plus = (lista: Oferta[]) => lista.map(({ plu }) => plu);

describe("ofertas", () => {
  it("ordena lo tuyo: más comprado, después en tus productos, después por nombre", () => {
    expect(plus(ordenarTuyas(ofertas))).toEqual(["3", "2", "5", "4"]);
    expect(contarTuyas(ofertas)).toBe(4);
  });

  it("muestra lo tuyo, una categoría con lo tuyo primero, y una subcategoría", () => {
    expect(plus(ofertasVisibles(ofertas, { seleccion: TUYO, subcategoria: null, texto: "" }))).toEqual(["3", "2", "5", "4"]);
    expect(plus(ofertasVisibles(ofertas, { seleccion: "catv00001255", subcategoria: null, texto: "" }))).toEqual(["3", "2", "4", "1"]);
    expect(plus(ofertasVisibles(ofertas, { seleccion: "catv00001255", subcategoria: "Lácteos", texto: "" }))).toEqual(["4", "1"]);
  });

  it("el texto busca en todas las ofertas, sin tildes ni mayúsculas", () => {
    expect(plus(ofertasVisibles(ofertas, { seleccion: "catv00001256", subcategoria: null, texto: "AZUCAR" }))).toEqual(["6"]);
    expect(plus(ofertasVisibles(ofertas, { seleccion: TUYO, subcategoria: null, texto: "a" }))).toEqual(["3", "2", "5", "4", "6"]);
  });

  it("marca una oferta como en la lista y en tus productos sin tocar las demás", () => {
    const resultado = { ofertas } as ResultadoOfertas;
    const marcado = marcarEnLista(resultado, "1");
    expect(marcado.ofertas.find(({ plu }) => plu === "1")).toMatchObject({ enLista: true, enProductos: true });
    expect(marcado.ofertas.filter(({ enLista }) => enLista)).toHaveLength(1);
    expect(plus(marcado.ofertas.filter(({ enProductos }) => enProductos))).toEqual(["1", "2", "4"]);
    expect(resultado.ofertas[0]).toMatchObject({ enLista: false, enProductos: false });
  });
});
