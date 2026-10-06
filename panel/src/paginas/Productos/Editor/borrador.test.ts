import { describe, expect, it } from "vitest";
import type { ProductoMapeado } from "../../../tipos";
import { armarGuardado, borradorInicial, conEleccion, hayCambios, pasoDeCantidad, validarBorrador } from "./borrador";

const leche: ProductoMapeado = {
  clave: "leche",
  plu: "00251876",
  nombre: "Leche 1l",
  pesable: false,
  cantidad: 2,
  revisar: true,
};

describe("borrador del editor", () => {
  it("arranca desde un producto, uno ignorado o uno nuevo", () => {
    expect(borradorInicial(leche, "")).toEqual({
      clave: "leche",
      ignorar: false,
      plu: "00251876",
      nombre: "Leche 1l",
      pesable: false,
      cantidad: "2",
    });
    expect(borradorInicial({ clave: "vino", ignorar: true }, "")).toMatchObject({ clave: "vino", ignorar: true });
    expect(borradorInicial(undefined, "salsa rancha")).toEqual({
      clave: "salsa rancha",
      ignorar: false,
      plu: "",
      nombre: "",
      pesable: false,
      cantidad: "",
    });
  });

  it("guarda sin revisar y con la cantidad como número, aceptando coma decimal", () => {
    const borrador = borradorInicial(leche, "");
    expect(armarGuardado(borrador)).toEqual({ plu: "00251876", nombre: "Leche 1l", pesable: false, cantidad: 2 });
    expect(armarGuardado({ ...borrador, cantidad: " " })).toEqual({ plu: "00251876", nombre: "Leche 1l", pesable: false });
    expect(armarGuardado({ ...borrador, pesable: true, cantidad: "1,5" })).toEqual({
      plu: "00251876",
      nombre: "Leche 1l",
      pesable: true,
      cantidad: 1.5,
    });
    expect(armarGuardado({ ...borrador, ignorar: true })).toEqual({ ignorar: true });
  });

  it("valida clave, producto elegido, nombre y cantidad", () => {
    expect(validarBorrador(borradorInicial(leche, ""))).toEqual({});
    expect(Object.keys(validarBorrador(borradorInicial(undefined, " "))).sort()).toEqual(["clave", "nombre", "plu"]);
    expect(validarBorrador({ ...borradorInicial(leche, ""), cantidad: "0" })).toHaveProperty("cantidad");
    expect(validarBorrador({ ...borradorInicial(undefined, "vino"), ignorar: true })).toEqual({});
  });

  it("pide elegir un producto si el mapeo no tiene PLU", () => {
    const sinPlu = borradorInicial({ clave: "pan", plu: "", nombre: "Pan", pesable: false, revisar: true }, "");
    expect(validarBorrador(sinPlu)).toEqual({ plu: "Elegí un producto de Coto" });
  });

  it("elegir un resultado cambia PLU, nombre y pesable y conserva el resto", () => {
    expect(conEleccion(borradorInicial(leche, ""), { plu: "00000446", nombre: "Banana", pesable: true })).toEqual({
      clave: "leche",
      ignorar: false,
      plu: "00000446",
      nombre: "Banana",
      pesable: true,
      cantidad: "2",
    });
  });

  it("usa pasos de 0,25 para pesables y detecta cambios", () => {
    expect(pasoDeCantidad(true)).toBe(0.25);
    expect(pasoDeCantidad(false)).toBe(1);
    const inicial = borradorInicial(leche, "");
    expect(hayCambios(inicial, { ...inicial })).toBe(false);
    expect(hayCambios(inicial, { ...inicial, cantidad: "3" })).toBe(true);
  });
});
