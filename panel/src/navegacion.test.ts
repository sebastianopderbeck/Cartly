import { describe, expect, it } from "vitest";
import { armarHash, leerHash } from "./navegacion";

describe("navegación por hash", () => {
  it("lee la pestaña y los parámetros", () => {
    const { pestana, parametros } = leerHash("#/productos?editar=jugo%20de%20naranja");
    expect(pestana).toBe("productos");
    expect(parametros.get("editar")).toBe("jugo de naranja");
    expect(leerHash("#/ofertas?categoria=catv00001254").pestana).toBe("ofertas");
  });

  it("vuelve a productos si el hash no es conocido", () => {
    expect(leerHash("").pestana).toBe("productos");
    expect(leerHash("#/otra").pestana).toBe("productos");
    expect(leerHash("#/ajustes").pestana).toBe("ajustes");
  });

  it("arma el hash con y sin parámetros", () => {
    expect(armarHash("ajustes")).toBe("#/ajustes");
    expect(armarHash("productos", { agregar: "salsa rancha" })).toBe("#/productos?agregar=salsa+rancha");
    expect(leerHash(armarHash("productos", { agregar: "salsa rancha" })).parametros.get("agregar")).toBe("salsa rancha");
  });
});
