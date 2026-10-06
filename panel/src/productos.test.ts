import { describe, expect, it } from "vitest";
import {
  contarPorFiltro,
  filtrarProductos,
  filtroInicial,
  reemplazarProducto,
  sinRevisar,
} from "./productos";
import type { Producto } from "./tipos";

const productos: Producto[] = [
  { clave: "azucar", plu: "00614276", nombre: "Azúcar La Campechana 1kg", pesable: false, revisar: true },
  { clave: "banana", plu: "00000446", nombre: "Banana Cavendish X Kg", pesable: true },
  { clave: "vino", ignorar: true },
];

const claves = (lista: Producto[]) => lista.map(({ clave }) => clave);

describe("productos", () => {
  it("cuenta por filtro", () => {
    expect(contarPorFiltro(productos)).toEqual({ revisar: 1, todos: 3, ignorados: 1 });
  });

  it("filtra por estado y por texto sin importar tildes ni mayúsculas", () => {
    expect(claves(filtrarProductos(productos, "revisar", ""))).toEqual(["azucar"]);
    expect(claves(filtrarProductos(productos, "todos", "AZÚCAR"))).toEqual(["azucar"]);
    expect(claves(filtrarProductos(productos, "todos", "446"))).toEqual(["banana"]);
    expect(claves(filtrarProductos(productos, "ignorados", ""))).toEqual(["vino"]);
  });

  it("arranca en para revisar solo si hay alguno", () => {
    expect(filtroInicial(productos)).toBe("revisar");
    expect(filtroInicial(productos.slice(1))).toBe("todos");
  });

  it("reemplaza o agrega manteniendo el orden por clave", () => {
    expect(claves(reemplazarProducto(productos, { clave: "arroz", ignorar: true }))).toEqual([
      "arroz",
      "azucar",
      "banana",
      "vino",
    ]);
    const reemplazados = reemplazarProducto(productos, { clave: "vino", plu: "1", nombre: "Vino", pesable: false });
    expect(reemplazados).toHaveLength(3);
    expect(reemplazados[2]).toEqual({ clave: "vino", plu: "1", nombre: "Vino", pesable: false });
  });

  it("sinRevisar quita la marca y conserva la cantidad", () => {
    expect(
      sinRevisar({ clave: "leche", plu: "1", nombre: "Leche", pesable: false, cantidad: 2, revisar: true }),
    ).toEqual({ plu: "1", nombre: "Leche", pesable: false, cantidad: 2 });
    expect(sinRevisar({ clave: "pan", plu: "2", nombre: "Pan", pesable: false })).toEqual({
      plu: "2",
      nombre: "Pan",
      pesable: false,
    });
  });
});
