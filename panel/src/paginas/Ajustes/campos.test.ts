import { describe, expect, it } from "vitest";
import type { Ajustes } from "../../tipos";
import { aAjustes, aFormulario, GRUPOS } from "./campos";

const ajustes: Ajustes = {
  listaRecordatorios: "Compras",
  sucursal: "090",
  appChrome: "Google Chrome",
  puertoChrome: 9333,
  esperaLoginMinutos: 5,
  guardarNuevos: true,
  pausaEntreProductosMs: 300,
  claveBusqueda: null,
};

describe("campos de ajustes", () => {
  it("pasa números a texto y la clave vacía a null, ida y vuelta", () => {
    const formulario = aFormulario(ajustes);
    expect(formulario.puertoChrome).toBe("9333");
    expect(formulario.claveBusqueda).toBe("");
    expect(aAjustes(formulario)).toEqual(ajustes);
    expect(aAjustes({ ...formulario, claveBusqueda: " key_abc ", pausaEntreProductosMs: "0" })).toMatchObject({
      claveBusqueda: "key_abc",
      pausaEntreProductosMs: 0,
    });
  });

  it("cubre cada ajuste una sola vez", () => {
    const campos = GRUPOS.flatMap(({ campos: definiciones }) => definiciones.map(({ campo }) => campo));
    expect([...campos].sort()).toEqual(Object.keys(ajustes).sort());
  });
});
